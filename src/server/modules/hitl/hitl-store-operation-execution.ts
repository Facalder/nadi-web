import 'server-only'
import { BadRequestError, ConflictError, ForbiddenError } from '@/server/api/errors'
import { computeTrashPurgeDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import {
  receivePurchaseOrderBatch,
  softDeletePurchaseOrderBatch,
  updatePoStatusBatch
} from '@/server/modules/catalog/catalog-po-mutations'
import {
  findPurchaseOrderById,
  listPoItemsForOrders
} from '@/server/modules/catalog/catalog-po-queries'
import {
  closeShiftBatch,
  findOpenShiftForActor,
  findShiftById,
  openShiftBatch
} from '@/server/modules/pos/pos-shift-queries'
import { formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { STORE_OPERATION_PERMISSIONS } from '@/shared/store-operation'
import { collectBatchStatements } from './hitl-collect-statements'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'
import { planCategoryOperation, planOptionGroupOperation } from './hitl-store-catalog-execution'
import { storePayloadSchema, type StoreExecution, type StorePayload } from './hitl-store-payload'

type Plan = Promise<StoreExecution | { conflict: string }>

type PurchaseOrderRow = NonNullable<Awaited<ReturnType<typeof findPurchaseOrderById>>>

function actorStamp(ctx: BuildExecutionContext, actorId: string) {
  return {
    workspaceId: ctx.workspaceId,
    actorId,
    actorRole: ctx.actorRole,
    requestId: ctx.requestId,
    now: ctx.now
  }
}

async function planShiftOperation(
  ctx: BuildExecutionContext,
  payload: StorePayload,
  actorId: string
): Plan {
  const stamp = actorStamp(ctx, actorId)
  if (payload.operation === 'shift_open') {
    if (await findOpenShiftForActor(ctx.db, ctx.workspaceId, actorId)) {
      return { conflict: 'Kamu masih punya shift yang terbuka' }
    }
    const id = crypto.randomUUID()
    const openingCashIdr = payload.openingCashIdr ?? 0
    return {
      entityType: 'pos_shift',
      entityId: id,
      write: (db: AppDatabase) => openShiftBatch(db, { ...stamp, id, openingCashIdr, notes: null })
    }
  }
  const shift = await findShiftById(ctx.db, ctx.workspaceId, payload.targetId ?? '')
  if (!shift || shift.status !== 'open') return { conflict: 'Shift itu sudah ditutup' }
  const permissions = ctx.actorPermissions ?? []
  const managesOthers =
    hasPermission(permissions, 'pos:void') || hasPermission(permissions, 'cashflow:manage')
  if (shift.openedBy !== actorId && !managesOthers) {
    throw new ForbiddenError('Kamu hanya dapat menutup shift kasir milikmu sendiri')
  }
  const actualCashIdr = payload.actualCashIdr ?? null
  return {
    entityType: 'pos_shift',
    entityId: shift.id,
    write: (db: AppDatabase) =>
      closeShiftBatch(db, { ...stamp, shiftId: shift.id, actualCashIdr, notes: null })
  }
}

async function planReceive(
  ctx: BuildExecutionContext,
  po: PurchaseOrderRow,
  actorId: string
): Promise<StoreExecution> {
  const items = await listPoItemsForOrders(ctx.db, ctx.workspaceId, [po.id])
  const cashflowRecord =
    po.totalIdr > 0
      ? {
          id: crypto.randomUUID(),
          description: `Belanja stok ${po.poNumber} (${po.supplierName})`,
          amountIdr: po.totalIdr
        }
      : undefined
  return {
    entityType: 'purchase_order_operation',
    entityId: po.id,
    write: (db) =>
      receivePurchaseOrderBatch(db, {
        ...actorStamp(ctx, actorId),
        poId: po.id,
        cashflowRecord,
        items: items.map((item) => ({
          productId: item.productId,
          qtyOrdered: item.qtyOrdered,
          nextStockQty: item.currentStockQty + item.qtyOrdered
        }))
      })
  }
}

async function planPurchaseOrderOperation(
  ctx: BuildExecutionContext,
  payload: StorePayload,
  actorId: string
): Plan {
  const po = await findPurchaseOrderById(ctx.db, ctx.workspaceId, payload.targetId ?? '')
  if (!po) return { conflict: `${payload.label} sudah tidak ada` }
  const base = { ...actorStamp(ctx, actorId), poId: po.id }
  const target = { entityType: 'purchase_order_operation', entityId: po.id }
  const stale = { conflict: `Status ${po.poNumber} sudah berubah` }
  if (payload.operation === 'po_issue') {
    if (po.status !== 'draft') return stale
    if (po.totalIdr > ctx.limits.maxPoAmountIdr) {
      throw new ForbiddenError(`Belanja ${formatIdr(po.totalIdr)} melebihi batas jabatanmu`)
    }
    return { ...target, write: (db) => updatePoStatusBatch(db, { ...base, status: 'issued' }) }
  }
  if (payload.operation === 'po_cancel') {
    if (po.status !== 'draft' && po.status !== 'issued') return stale
    return { ...target, write: (db) => updatePoStatusBatch(db, { ...base, status: 'cancelled' }) }
  }
  if (payload.operation === 'po_delete') {
    if (po.status === 'received') {
      throw new ConflictError('Belanja yang sudah diterima tidak dapat dihapus')
    }
    return {
      ...target,
      write: (db) =>
        softDeletePurchaseOrderBatch(db, {
          ...base,
          displayName: po.poNumber,
          snapshotJson: JSON.stringify({ id: po.id, poNumber: po.poNumber }),
          purgeAfter: computeTrashPurgeDate(ctx.now)
        })
    }
  }
  return po.status === 'issued' ? planReceive(ctx, po, actorId) : stale
}

function planOperation(ctx: BuildExecutionContext, payload: StorePayload, actorId: string): Plan {
  if (payload.operation.startsWith('shift_')) return planShiftOperation(ctx, payload, actorId)
  if (payload.operation.startsWith('po_')) return planPurchaseOrderOperation(ctx, payload, actorId)
  if (payload.operation.startsWith('category_')) {
    return planCategoryOperation(ctx, payload, actorId)
  }
  return planOptionGroupOperation(ctx, payload, actorId)
}

export async function buildStoreOperationStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft | { conflict: string }> {
  const parsed = storePayloadSchema.safeParse(ctx.payload)
  if (!parsed.success) throw new BadRequestError('Isi saran operasional tidak valid')
  const permission = STORE_OPERATION_PERMISSIONS[parsed.data.operation]
  if (!ctx.actorId || !hasPermission(ctx.actorPermissions ?? [], permission)) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin menjalankan saran ini')
  }
  const plan = await planOperation(ctx, parsed.data, ctx.actorId)
  if ('conflict' in plan) return plan
  return {
    statements: await collectBatchStatements(ctx.db, plan.write),
    executedEntityType: plan.entityType,
    executedEntityId: plan.entityId
  }
}
