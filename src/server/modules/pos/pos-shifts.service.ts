import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import type { PosShiftStatus } from '@/shared/enums'
import { hasPermission } from '@/shared/permissions'
import {
  ALLOWED_KITCHEN_TRANSITIONS,
  groupTxItems,
  mapShiftDto,
  mapTransactionDto
} from './pos-mappers'
import { findTransactionById, listTransactionItemsForOrders } from './pos-queries'
import {
  closeShiftBatch,
  findOpenShiftForActor,
  findShiftById,
  listKitchenTransactions,
  listRecentCompletedKitchenTransactions,
  listShiftsCursor,
  openShiftBatch,
  sumShiftCashSales
} from './pos-shift-queries'
import { updateKitchenStatusBatch } from './pos-void-mutations'
import type {
  CloseShiftInput,
  OpenShiftInput,
  PosShiftDto,
  PosTransactionDto,
  UpdateKitchenStatusInput
} from './pos.types'

export async function listWorkspaceShifts(
  actor: AuthActor,
  query: { cursor?: string; limit?: number; status?: PosShiftStatus },
  bindings: RuntimeBindings
): Promise<CursorPage<PosShiftDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listShiftsCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    status: query.status,
    cursorOpenedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.openedAt, id: row.id }))
  return { ...page, items: page.items.map(mapShiftDto) }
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
    throw new ConflictError('Anda masih memiliki shift kasir yang terbuka', 'OPEN_SHIFT_EXISTS')
  }
  const shiftId = crypto.randomUUID()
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
  const created = await findShiftById(db, workspace.workspaceId, shiftId)
  if (!created) {
    throw new NotFoundError('Shift kasir tidak ditemukan')
  }
  return mapShiftDto(created)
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
  const canCloseOthers =
    hasPermission(workspace.effectivePermissions, 'pos:void') ||
    hasPermission(workspace.effectivePermissions, 'cashflow:manage')
  if (shift.openedBy !== actor.userId && !canCloseOthers) {
    throw new ForbiddenError(
      'Anda hanya dapat menutup shift kasir milik Anda sendiri',
      'SHIFT_OWNERSHIP_REQUIRED'
    )
  }
  const cashSales = await sumShiftCashSales(db, workspace.workspaceId, shiftId)
  const expectedCashIdr = shift.openingCashIdr + cashSales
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
  })
  const closed = await findShiftById(db, workspace.workspaceId, shiftId)
  if (!closed) {
    throw new NotFoundError('Shift kasir tidak ditemukan')
  }
  return mapShiftDto(closed)
}

export async function listWorkspaceKitchenQueue(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<PosTransactionDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const rows = await listKitchenTransactions(db, workspace.workspaceId)
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(
      db,
      workspace.workspaceId,
      rows.map((row) => row.id)
    )
  )
  return rows.map((row) => mapTransactionDto(row, itemMap.get(row.id) ?? []))
}

export async function listWorkspaceRecentKitchen(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<PosTransactionDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const rows = await listRecentCompletedKitchenTransactions(db, workspace.workspaceId)
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(
      db,
      workspace.workspaceId,
      rows.map((row) => row.id)
    )
  )
  return rows.map((row) => mapTransactionDto(row, itemMap.get(row.id) ?? []))
}

export async function updateWorkspaceKitchenStatus(
  actor: AuthActor,
  txId: string,
  input: UpdateKitchenStatusInput,
  bindings: RuntimeBindings
): Promise<PosTransactionDto> {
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
  await updateKitchenStatusBatch(db, {
    txId,
    workspaceId: workspace.workspaceId,
    fulfillmentStatus: input.fulfillmentStatus,
    now: new Date()
  })
  await bumpModuleCache('pos', bindings)
  const updated = await findTransactionById(db, workspace.workspaceId, txId)
  if (!updated) {
    throw new NotFoundError('Pesanan dapur tidak ditemukan')
  }
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(db, workspace.workspaceId, [txId])
  )
  return mapTransactionDto(updated, itemMap.get(txId) ?? [])
}
