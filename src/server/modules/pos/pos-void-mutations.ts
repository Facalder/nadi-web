import 'server-only'
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  customers,
  posTransactions,
  products,
  stockMovements,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { PosFulfillmentStatus } from '@/shared/enums'
import { buildRollupReversal, sumLinesByProduct, type SoldLine } from './pos-rollups'
import { buildOpenShiftGuard } from './pos-shift-cash'

export async function updateKitchenStatusBatch(
  db: AppDatabase,
  params: {
    txId: string
    workspaceId: string
    fromStatus: PosFulfillmentStatus
    fulfillmentStatus: 'queued' | 'preparing' | 'ready' | 'completed'
    now: Date
  }
): Promise<boolean> {
  const updated = await db
    .update(posTransactions)
    .set({ fulfillmentStatus: params.fulfillmentStatus, updatedAt: params.now })
    .where(
      and(
        eq(posTransactions.id, params.txId),
        eq(posTransactions.workspaceId, params.workspaceId),
        eq(posTransactions.status, 'completed'),
        eq(posTransactions.fulfillmentStatus, params.fromStatus),
        isNull(posTransactions.deletedAt)
      )
    )
    .returning({ id: posTransactions.id })
  return updated.length > 0
}

export async function listTxStockMovements(db: AppDatabase, workspaceId: string, txId: string) {
  return db
    .select({
      productId: stockMovements.productId,
      qtyDelta: stockMovements.qtyDelta,
      currentStockQty: products.stockQty
    })
    .from(stockMovements)
    .innerJoin(products, eq(stockMovements.productId, products.id))
    .where(
      and(
        eq(stockMovements.workspaceId, workspaceId),
        eq(stockMovements.referenceType, 'pos_transaction'),
        eq(stockMovements.referenceId, txId)
      )
    )
}

function buildVoidGuard(db: AppDatabase, workspaceId: string, txId: string) {
  return db.insert(posTransactions).select(
    db
      .select()
      .from(posTransactions)
      .where(
        and(
          eq(posTransactions.id, txId),
          eq(posTransactions.workspaceId, workspaceId),
          ne(posTransactions.status, 'completed')
        )
      )
  )
}

type VoidBatchParams = {
  txId: string
  workspaceId: string
  customerId: string | null
  totalIdr: number
  businessDate: string
  reason: string
  items: SoldLine[]
  stockReversals: Array<{ productId: string; restoreQty: number; qtyAfter: number }>
  refundShiftId: string | null
  guardShiftId: string | null
  outsideDrawer: boolean
  actorId: string
  actorRole: string
  requestId?: string
  now: Date
}

function buildVoidAudit(db: AppDatabase, params: VoidBatchParams) {
  return db.insert(auditLogs).values({
    workspaceId: params.workspaceId,
    requestId: params.requestId ?? null,
    eventCategory: 'pos',
    action: 'pos_transaction_voided',
    entityType: 'pos_transaction',
    entityId: params.txId,
    actorId: params.actorId,
    actorRole: params.actorRole,
    humanDiffJson: JSON.stringify({
      reason: params.reason,
      totalIdr: params.totalIdr,
      ...(params.refundShiftId ? { refundShiftId: params.refundShiftId } : {}),
      ...(params.outsideDrawer ? { refundOutsideDrawer: true } : {})
    }),
    executionStatus: 'success',
    occurredAt: params.now
  })
}

export async function voidPosTransactionBatch(
  db: AppDatabase,
  params: VoidBatchParams
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    buildVoidGuard(db, params.workspaceId, params.txId),
    ...(params.guardShiftId
      ? [buildOpenShiftGuard(db, params.workspaceId, params.guardShiftId)]
      : []),
    db
      .update(posTransactions)
      .set({
        status: 'voided',
        fulfillmentStatus: 'voided',
        voidReason: params.reason,
        voidedBy: params.actorId,
        voidedAt: params.now,
        refundShiftId: params.refundShiftId,
        updatedAt: params.now
      })
      .where(
        and(
          eq(posTransactions.id, params.txId),
          eq(posTransactions.workspaceId, params.workspaceId),
          eq(posTransactions.status, 'completed'),
          isNull(posTransactions.deletedAt)
        )
      ),
    ...params.stockReversals.map((rev) =>
      db
        .update(products)
        .set({ stockQty: sql`${products.stockQty} + ${rev.restoreQty}`, updatedAt: params.now })
        .where(
          and(
            eq(products.id, rev.productId),
            eq(products.workspaceId, params.workspaceId),
            isNull(products.deletedAt)
          )
        )
    ),
    ...sumLinesByProduct(params.items).map((item) =>
      buildRollupReversal(db, params.workspaceId, params.businessDate, item, params.now)
    ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    buildVoidAudit(db, params)
  ]

  if (params.stockReversals.length > 0) {
    stmts.push(
      ...buildInsertStatements(
        db,
        stockMovements,
        params.stockReversals.map((rev) => ({
          workspaceId: params.workspaceId,
          productId: rev.productId,
          movementType: 'pos_void' as const,
          qtyDelta: rev.restoreQty,
          qtyAfter: rev.qtyAfter,
          referenceType: 'pos_void',
          referenceId: params.txId,
          actorId: params.actorId,
          createdAt: params.now
        }))
      )
    )
  }
  if (params.customerId) {
    stmts.push(
      db
        .update(customers)
        .set({
          totalOrdersCount: sql`MAX(0, ${customers.totalOrdersCount} - 1)`,
          totalSpentIdr: sql`MAX(0, ${customers.totalSpentIdr} - ${params.totalIdr})`,
          updatedAt: params.now
        })
        .where(
          and(
            eq(customers.id, params.customerId),
            eq(customers.workspaceId, params.workspaceId),
            isNull(customers.deletedAt)
          )
        )
    )
  }

  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}
