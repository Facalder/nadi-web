import 'server-only'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { formatIdr } from '@/shared/format'
import { groupPoItems, mapPurchaseOrderDto } from './catalog-mappers'
import {
  createPurchaseOrderBatch,
  receivePurchaseOrderBatch,
  softDeletePurchaseOrderBatch,
  updatePoStatusBatch
} from './catalog-po-mutations'
import {
  findPurchaseOrderById,
  findPurchaseOrderByNumber,
  findWorkspacePoPolicyLimits,
  listPoItemsForOrders,
  listPurchaseOrdersCursor
} from './catalog-po-queries'
import { findActiveProductsByIds } from './catalog-product-queries'
import { findSupplierById } from './catalog-supplier-queries'
import type { CreatePurchaseOrderInput, ListCursorQuery, PurchaseOrderDto } from './catalog.types'

export async function listWorkspacePurchaseOrders(
  actor: AuthActor,
  query: ListCursorQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<PurchaseOrderDto>> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listPurchaseOrdersCursor(db, {
    workspaceId: workspace.workspaceId,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  const itemMap = groupPoItems(
    await listPoItemsForOrders(
      db,
      workspace.workspaceId,
      page.items.map((item) => item.id)
    )
  )
  return {
    ...page,
    items: page.items.map((row) => mapPurchaseOrderDto(row, itemMap.get(row.id) ?? []))
  }
}

export async function getWorkspacePurchaseOrder(
  actor: AuthActor,
  poId: string,
  bindings: RuntimeBindings
): Promise<PurchaseOrderDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const po = await findPurchaseOrderById(db, workspace.workspaceId, poId)
  if (!po) {
    throw new NotFoundError('Belanja stok tidak ditemukan')
  }
  const itemMap = groupPoItems(await listPoItemsForOrders(db, workspace.workspaceId, [poId]))
  return mapPurchaseOrderDto(po, itemMap.get(poId) ?? [])
}

async function assertPoWithinRoleLimit(
  db: AppDatabase,
  workspace: WorkspaceAccessContext,
  totalIdr: number
): Promise<void> {
  if (workspace.systemKey === 'owner') {
    return
  }
  const policy = await findWorkspacePoPolicyLimits(db, workspace.workspaceId)
  const cap = policy
    ? Math.min(workspace.maxPoAmountIdr ?? policy.managerMaxPoAmountIdr, policy.maxPoAmountIdr)
    : workspace.maxPoAmountIdr
  if (cap !== null && totalIdr > cap) {
    throw new ForbiddenError(
      `Total belanja stok ${formatIdr(totalIdr)} melebihi batas delegasi jabatan (${formatIdr(cap)})`,
      'DELEGATION_LIMIT_EXCEEDED'
    )
  }
}

export async function createWorkspacePurchaseOrder(
  actor: AuthActor,
  input: CreatePurchaseOrderInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PurchaseOrderDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!(await findSupplierById(db, workspace.workspaceId, input.supplierId))) {
    throw new NotFoundError('Pemasok tidak ditemukan')
  }
  const poNumber =
    input.poNumber?.trim().toUpperCase() || `PO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  if (await findPurchaseOrderByNumber(db, workspace.workspaceId, poNumber)) {
    throw new ConflictError('Nomor belanja stok sudah digunakan', 'PO_NUMBER_CONFLICT')
  }
  const productIds = Array.from(new Set(input.items.map((item) => item.productId)))
  if (productIds.length !== input.items.length) {
    throw new BadRequestError('Bahan atau menu di belanja stok tidak boleh duplikat')
  }
  const foundProducts = await findActiveProductsByIds(db, workspace.workspaceId, productIds)
  if (foundProducts.length !== productIds.length) {
    throw new NotFoundError('Sebagian bahan atau menu pada belanja stok tidak ditemukan')
  }

  const lineItems = input.items.map((item) => ({
    ...item,
    subtotalIdr: item.qtyOrdered * item.unitCostIdr
  }))
  const totalIdr = lineItems.reduce((sum, item) => sum + item.subtotalIdr, 0)
  await assertPoWithinRoleLimit(db, workspace, totalIdr)
  const poId = crypto.randomUUID()
  const expectedAt = input.expectedAt ? new Date(input.expectedAt) : null
  if (expectedAt && Number.isNaN(expectedAt.getTime())) {
    throw new BadRequestError('Tanggal perkiraan tiba tidak valid')
  }

  await createPurchaseOrderBatch(db, {
    id: poId,
    workspaceId: workspace.workspaceId,
    poNumber,
    supplierId: input.supplierId,
    status: input.issueNow ? 'issued' : 'draft',
    totalIdr,
    expectedAt,
    notes: input.notes?.trim() || null,
    items: lineItems,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpModuleCache('catalog', bindings)
  return getWorkspacePurchaseOrder(actor, poId, bindings)
}

export async function transitionWorkspacePurchaseOrder(
  actor: AuthActor,
  poId: string,
  action: 'issue' | 'receive' | 'cancel',
  bindings: RuntimeBindings,
  requestId?: string,
  options?: { recordCashflow?: boolean }
): Promise<PurchaseOrderDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findPurchaseOrderById(db, workspace.workspaceId, poId)
  if (!existing) {
    throw new NotFoundError('Belanja stok tidak ditemukan')
  }
  const now = new Date()

  if (action === 'issue') {
    if (existing.status !== 'draft') {
      throw new ConflictError(
        'Hanya belanja stok berstatus draf yang dapat dikirim',
        'INVALID_PO_STATE'
      )
    }
    await assertPoWithinRoleLimit(db, workspace, existing.totalIdr)
    await updatePoStatusBatch(db, {
      poId,
      workspaceId: workspace.workspaceId,
      status: 'issued',
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
  } else if (action === 'cancel') {
    if (existing.status !== 'draft' && existing.status !== 'issued') {
      throw new ConflictError(
        'Belanja stok yang sudah diterima atau dibatalkan tidak bisa dibatalkan',
        'INVALID_PO_STATE'
      )
    }
    await updatePoStatusBatch(db, {
      poId,
      workspaceId: workspace.workspaceId,
      status: 'cancelled',
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
  } else {
    if (existing.status !== 'issued') {
      throw new ConflictError(
        'Hanya belanja stok berstatus dikirim yang dapat diterima',
        'INVALID_PO_STATE'
      )
    }
    const items = await listPoItemsForOrders(db, workspace.workspaceId, [poId])
    const shouldRecordCashflow = (options?.recordCashflow ?? true) && existing.totalIdr > 0
    await receivePurchaseOrderBatch(db, {
      poId,
      workspaceId: workspace.workspaceId,
      items: items.map((item) => ({
        productId: item.productId,
        qtyOrdered: item.qtyOrdered,
        nextStockQty: item.currentStockQty + item.qtyOrdered
      })),
      cashflowRecord: shouldRecordCashflow
        ? {
            id: crypto.randomUUID(),
            description: `Belanja stok ${existing.poNumber} (${existing.supplierName})`,
            amountIdr: existing.totalIdr
          }
        : undefined,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now
    })
    await bumpModuleCache('pos', bindings)
  }

  await bumpModuleCache('catalog', bindings)
  return getWorkspacePurchaseOrder(actor, poId, bindings)
}

export async function deleteWorkspacePurchaseOrder(
  actor: AuthActor,
  poId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; poId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findPurchaseOrderById(db, workspace.workspaceId, poId)
  if (!existing) {
    throw new NotFoundError('Belanja stok tidak ditemukan')
  }
  if (existing.status === 'received') {
    throw new ConflictError(
      'Belanja stok yang sudah diterima tidak dapat dihapus',
      'PO_ALREADY_RECEIVED'
    )
  }
  const now = new Date()
  await softDeletePurchaseOrderBatch(db, {
    poId,
    workspaceId: workspace.workspaceId,
    displayName: existing.poNumber,
    snapshotJson: JSON.stringify({ id: existing.id, poNumber: existing.poNumber }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('catalog', bindings)
  return { deleted: true, poId }
}
