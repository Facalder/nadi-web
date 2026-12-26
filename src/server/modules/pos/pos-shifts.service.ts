import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  decodeTimestampCursor,
  isSqlitePrimaryKeyConflict,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { markEntityNotificationsReadSafe } from '@/server/modules/notifications/notifications.service'
import type { CursorPage } from '@/shared/api-contract'
import type { PosShiftStatus } from '@/shared/enums'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  ALLOWED_KITCHEN_TRANSITIONS,
  groupTxItems,
  mapKitchenOrderDto,
  mapShiftDto
} from './pos-mappers'
import {
  findKitchenMarker,
  listKitchenTransactions,
  listRecentCompletedKitchenTransactions,
  listRecentVoidedKitchenTransactions
} from './pos-kitchen-queries'
import { findTransactionById, listTransactionItemsForOrders } from './pos-queries'
import {
  closeShiftBatch,
  findOpenShiftForActor,
  findShiftById,
  listShiftsCursor,
  openShiftBatch,
  sumShiftCashflowDelta,
  sumShiftCashSales
} from './pos-shift-queries'
import { updateKitchenStatusBatch } from './pos-void-mutations'
import type {
  CloseShiftInput,
  OpenShiftInput,
  PosKitchenOrderDto,
  PosShiftDto,
  UpdateKitchenStatusInput
} from './pos.types'

function canManageOtherShifts(permissions: readonly Permission[]): boolean {
  return hasPermission(permissions, 'pos:void') || hasPermission(permissions, 'cashflow:manage')
}

export async function listWorkspaceShifts(
  actor: AuthActor,
  query: { cursor?: string; limit?: number; status?: PosShiftStatus; mine?: 'true' },
  bindings: RuntimeBindings
): Promise<CursorPage<PosShiftDto>> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listShiftsCursor(db, {
    workspaceId: workspace.workspaceId,
    status: query.status,
    openedBy:
      !query.mine && canManageOtherShifts(workspace.effectivePermissions)
        ? undefined
        : actor.userId,
    cursorOpenedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.openedAt, id: row.id }))
  const items = await Promise.all(
    page.items.map(async (row) => {
      const dto = mapShiftDto(row)
      if (row.status !== 'open') {
        return dto
      }
      const [cashSales, cashflowDelta] = await Promise.all([
        sumShiftCashSales(db, workspace.workspaceId, row.id),
        sumShiftCashflowDelta(db, workspace.workspaceId, row.id)
      ])
      return { ...dto, expectedCashIdr: row.openingCashIdr + cashSales + cashflowDelta }
    })
  )
  return { ...page, items }
}

export async function openWorkspaceShift(
  actor: AuthActor,
  input: OpenShiftInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PosShiftDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (await findOpenShiftForActor(db, workspace.workspaceId, actor.userId)) {
    throw new ConflictError('Kamu masih memiliki shift kasir yang terbuka', 'OPEN_SHIFT_EXISTS')
  }
  const shiftId = crypto.randomUUID()
  try {
    await openShiftBatch(db, {
      id: shiftId,
      workspaceId: workspace.workspaceId,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      openingCashIdr: input.openingCashIdr,
      notes: input.notes?.trim() || null,
      requestId,
      now: new Date()
    })
  } catch (error) {
    if (isSqlitePrimaryKeyConflict(error)) {
      throw new ConflictError('Kamu masih memiliki shift kasir yang terbuka', 'OPEN_SHIFT_EXISTS')
    }
    throw error
  }
  const created = await findShiftById(db, workspace.workspaceId, shiftId)
  if (!created) {
    throw new NotFoundError('Shift kasir tidak ditemukan')
  }
  return { ...mapShiftDto(created), expectedCashIdr: created.openingCashIdr }
}

export async function closeWorkspaceShift(
  actor: AuthActor,
  shiftId: string,
  input: CloseShiftInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PosShiftDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const shift = await findShiftById(db, workspace.workspaceId, shiftId)
  if (!shift) {
    throw new NotFoundError('Shift kasir tidak ditemukan')
  }
  if (shift.status !== 'open') {
    throw new ConflictError('Shift kasir sudah ditutup sebelumnya', 'SHIFT_ALREADY_CLOSED')
  }
  if (shift.openedBy !== actor.userId && !canManageOtherShifts(workspace.effectivePermissions)) {
    throw new ForbiddenError(
      'Kamu hanya dapat menutup shift kasir milikmu sendiri',
      'SHIFT_OWNERSHIP_REQUIRED'
    )
  }
  const [cashSales, shiftCashflowDelta] = await Promise.all([
    sumShiftCashSales(db, workspace.workspaceId, shiftId),
    sumShiftCashflowDelta(db, workspace.workspaceId, shiftId)
  ])
  const expectedCashIdr = shift.openingCashIdr + cashSales + shiftCashflowDelta
  const varianceIdr = input.actualCashIdr - expectedCashIdr
  await closeShiftBatch(db, {
    shiftId,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    expectedCashIdr,
    actualCashIdr: input.actualCashIdr,
    varianceIdr,
    notes: input.notes !== undefined ? input.notes?.trim() || null : null,
    requestId,
    now: new Date()
  }).catch(async (error: unknown) => {
    const current = await findShiftById(db, workspace.workspaceId, shiftId)
    if (current?.status !== 'open') {
      throw new ConflictError('Shift kasir sudah ditutup sebelumnya', 'SHIFT_ALREADY_CLOSED')
    }
    throw error
  })
  const closed = await findShiftById(db, workspace.workspaceId, shiftId)
  if (!closed) {
    throw new NotFoundError('Shift kasir tidak ditemukan')
  }
  return mapShiftDto(closed)
}

const KITCHEN_WINDOW_MS = 60 * 60 * 1000

type KitchenRow = Awaited<ReturnType<typeof listKitchenTransactions>>[number]

async function toKitchenOrders(
  db: AppDatabase,
  workspaceId: string,
  rows: KitchenRow[]
): Promise<PosKitchenOrderDto[]> {
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(
      db,
      workspaceId,
      rows.map((row) => row.id)
    )
  )
  return rows.map((row) => mapKitchenOrderDto(row, itemMap.get(row.id) ?? []))
}

export async function listWorkspaceKitchenQueue(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<PosKitchenOrderDto[]> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  return toKitchenOrders(db, workspaceId, await listKitchenTransactions(db, workspaceId))
}

export async function getWorkspaceKitchenPulse(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<{ marker: string }> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const since = new Date(Date.now() - KITCHEN_WINDOW_MS)
  return { marker: await findKitchenMarker(requireDb(bindings), workspaceId, since) }
}

export async function listWorkspaceRecentKitchen(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<PosKitchenOrderDto[]> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const since = new Date(Date.now() - KITCHEN_WINDOW_MS)
  const rows = await listRecentCompletedKitchenTransactions(db, workspaceId, since)
  return toKitchenOrders(db, workspaceId, rows)
}

export async function listWorkspaceVoidedKitchen(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<PosKitchenOrderDto[]> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const since = new Date(Date.now() - KITCHEN_WINDOW_MS)
  const rows = await listRecentVoidedKitchenTransactions(db, workspaceId, since)
  return toKitchenOrders(db, workspaceId, rows)
}

export async function updateWorkspaceKitchenStatus(
  actor: AuthActor,
  txId: string,
  input: UpdateKitchenStatusInput,
  bindings: RuntimeBindings
): Promise<PosKitchenOrderDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const tx = await findTransactionById(db, workspace.workspaceId, txId)
  if (!tx || tx.status === 'voided') {
    throw new NotFoundError('Pesanan dapur tidak ditemukan')
  }
  const allowed = ALLOWED_KITCHEN_TRANSITIONS[tx.fulfillmentStatus] ?? []
  if (!allowed.includes(input.fulfillmentStatus)) {
    throw new ConflictError(
      `Status pesanan dari ${tx.fulfillmentStatus} tidak bisa diubah ke ${input.fulfillmentStatus}`,
      'INVALID_KITCHEN_TRANSITION'
    )
  }
  if (
    tx.fulfillmentStatus === 'completed' &&
    Date.now() - tx.updatedAt.getTime() > KITCHEN_WINDOW_MS
  ) {
    throw new ConflictError(
      'Pesanan yang selesai lebih dari 60 menit lalu tidak dapat dipanggil ulang',
      'KITCHEN_RECALL_EXPIRED'
    )
  }
  const applied = await updateKitchenStatusBatch(db, {
    txId,
    workspaceId: workspace.workspaceId,
    fromStatus: tx.fulfillmentStatus,
    fulfillmentStatus: input.fulfillmentStatus,
    now: new Date()
  })
  if (!applied) {
    throw new ConflictError(
      'Pesanan baru saja berubah. Muat ulang antrean dapur.',
      'INVALID_KITCHEN_TRANSITION'
    )
  }
  if (input.fulfillmentStatus === 'ready' || input.fulfillmentStatus === 'completed') {
    await markEntityNotificationsReadSafe(
      actor,
      { entityType: 'pos_transaction', entityId: txId },
      bindings
    )
  }
  const updated = await findTransactionById(db, workspace.workspaceId, txId)
  if (!updated) {
    throw new NotFoundError('Pesanan dapur tidak ditemukan')
  }
  const [order] = await toKitchenOrders(db, workspace.workspaceId, [updated])
  return order
}
