import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  customers,
  dailySalesRollups,
  posTransactions,
  products,
  stockMovements,
  workspaceAiPolicies
} from '@/server/db/schema'

type VoidItem = {
  productId: string
  qty: number
  unitPriceIdr: number
  unitCostIdr: number
  discountIdr: number
  lineTotalIdr: number
}

function buildRollupReversal(
  db: AppDatabase,
  workspaceId: string,
  businessDate: string,
  item: VoidItem,
  now: Date
): BatchItem<'sqlite'> {
  const gross = item.qty * item.unitPriceIdr
  const cogs = item.qty * item.unitCostIdr
  return db
    .update(dailySalesRollups)
    .set({
      unitsSold: sql`MAX(0, ${dailySalesRollups.unitsSold} - ${item.qty})`,
      grossRevenueIdr: sql`MAX(0, ${dailySalesRollups.grossRevenueIdr} - ${gross})`,
      discountIdr: sql`MAX(0, ${dailySalesRollups.discountIdr} - ${item.discountIdr})`,
      netRevenueIdr: sql`MAX(0, ${dailySalesRollups.netRevenueIdr} - ${item.lineTotalIdr})`,
      cogsIdr: sql`MAX(0, ${dailySalesRollups.cogsIdr} - ${cogs})`,
      txCount: sql`MAX(0, ${dailySalesRollups.txCount} - 1)`,
      updatedAt: now
    })
    .where(
      and(
        eq(dailySalesRollups.workspaceId, workspaceId),
        eq(dailySalesRollups.businessDate, businessDate),
        eq(dailySalesRollups.productId, item.productId)
      )
    )
}

export async function updateKitchenStatusBatch(
  db: AppDatabase,
  params: {
    txId: string
    workspaceId: string
    fulfillmentStatus: 'preparing' | 'ready' | 'completed'
    now: Date
  }
): Promise<void> {
  await db
    .update(posTransactions)
    .set({ fulfillmentStatus: params.fulfillmentStatus, updatedAt: params.now })
    .where(
      and(
        eq(posTransactions.id, params.txId),
        eq(posTransactions.workspaceId, params.workspaceId),
        isNull(posTransactions.deletedAt)
      )
    )
}

export async function voidPosTransactionBatch(
  db: AppDatabase,
  params: {
    txId: string
    workspaceId: string
    customerId: string | null
    totalIdr: number
    businessDate: string
    reason: string
    items: VoidItem[]
    stockReversals: Array<{ productId: string; restoreQty: number; qtyAfter: number }>
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    db
      .update(posTransactions)
      .set({
        status: 'voided',
        fulfillmentStatus: 'voided',
        voidReason: params.reason,
        voidedBy: params.actorId,
        voidedAt: params.now,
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
    ...params.items.map((item) =>
      buildRollupReversal(db, params.workspaceId, params.businessDate, item, params.now)
    ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'pos_transaction_voided',
      entityType: 'pos_transaction',
      entityId: params.txId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: JSON.stringify({ reason: params.reason, totalIdr: params.totalIdr }),
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]

  if (params.stockReversals.length > 0) {
    stmts.push(
      db.insert(stockMovements).values(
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
