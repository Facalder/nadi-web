import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import {
  customers,
  dailySalesRollups,
  posTransactionItems,
  posTransactions,
  products,
  stockMovements,
  workspaceAiPolicies
} from '@/server/db/schema'
import type {
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  StockMovementType
} from '@/shared/enums'

type CheckoutItem = {
  productId: string
  productNameSnapshot: string
  qty: number
  unitPriceIdr: number
  unitCostIdr: number
  discountIdr: number
  lineTotalIdr: number
}

type CheckoutBatchParams = {
  txId: string
  workspaceId: string
  shiftId: string | null
  receiptNo: string
  cashierId: string
  customerId: string | null
  appliedPromoId: string | null
  orderType: PosOrderType
  fulfillmentStatus: PosFulfillmentStatus
  paymentMethod: PosPaymentMethod
  subtotalIdr: number
  discountIdr: number
  totalIdr: number
  amountPaidIdr: number
  changeIdr: number
  idempotencyKey: string
  notes: string | null
  businessDate: string
  items: CheckoutItem[]
  stockDeductions: Array<{
    productId: string
    qtyDelta: number
    qtyAfter: number
    movementType: StockMovementType
  }>
  now: Date
}

function buildRollupUpsert(
  db: AppDatabase,
  workspaceId: string,
  businessDate: string,
  item: CheckoutItem,
  now: Date
): BatchItem<'sqlite'> {
  const gross = item.qty * item.unitPriceIdr
  const cogs = item.qty * item.unitCostIdr
  return db
    .insert(dailySalesRollups)
    .values({
      workspaceId,
      businessDate,
      productId: item.productId,
      unitsSold: item.qty,
      grossRevenueIdr: gross,
      discountIdr: item.discountIdr,
      netRevenueIdr: item.lineTotalIdr,
      cogsIdr: cogs,
      txCount: 1,
      updatedAt: now
    })
    .onConflictDoUpdate({
      target: [
        dailySalesRollups.workspaceId,
        dailySalesRollups.businessDate,
        dailySalesRollups.productId
      ],
      set: {
        unitsSold: sql`${dailySalesRollups.unitsSold} + ${item.qty}`,
        grossRevenueIdr: sql`${dailySalesRollups.grossRevenueIdr} + ${gross}`,
        discountIdr: sql`${dailySalesRollups.discountIdr} + ${item.discountIdr}`,
        netRevenueIdr: sql`${dailySalesRollups.netRevenueIdr} + ${item.lineTotalIdr}`,
        cogsIdr: sql`${dailySalesRollups.cogsIdr} + ${cogs}`,
        txCount: sql`${dailySalesRollups.txCount} + 1`,
        updatedAt: now
      }
    })
}

function buildTxHeadStatements(
  db: AppDatabase,
  params: CheckoutBatchParams
): BatchItem<'sqlite'>[] {
  return [
    db.insert(posTransactions).values({
      id: params.txId,
      workspaceId: params.workspaceId,
      shiftId: params.shiftId,
      receiptNo: params.receiptNo,
      cashierId: params.cashierId,
      customerId: params.customerId,
      appliedPromoId: params.appliedPromoId,
      orderType: params.orderType,
      fulfillmentStatus: params.fulfillmentStatus,
      paymentMethod: params.paymentMethod,
      subtotalIdr: params.subtotalIdr,
      discountIdr: params.discountIdr,
      totalIdr: params.totalIdr,
      amountPaidIdr: params.amountPaidIdr,
      changeIdr: params.changeIdr,
      status: 'completed',
      entrySource: 'pos_local',
      idempotencyKey: params.idempotencyKey,
      notes: params.notes,
      transactedAt: params.now,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(posTransactionItems).values(
      params.items.map((item) => ({
        workspaceId: params.workspaceId,
        transactionId: params.txId,
        productId: item.productId,
        productNameSnapshot: item.productNameSnapshot,
        qty: item.qty,
        unitPriceIdr: item.unitPriceIdr,
        unitCostIdr: item.unitCostIdr,
        discountIdr: item.discountIdr,
        lineTotalIdr: item.lineTotalIdr,
        createdAt: params.now
      }))
    )
  ]
}

export async function checkoutPosTransactionBatch(
  db: AppDatabase,
  params: CheckoutBatchParams
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    ...buildTxHeadStatements(db, params),
    ...params.stockDeductions.map((ded) =>
      db
        .update(products)
        .set({ stockQty: sql`${products.stockQty} + ${ded.qtyDelta}`, updatedAt: params.now })
        .where(
          and(
            eq(products.id, ded.productId),
            eq(products.workspaceId, params.workspaceId),
            isNull(products.deletedAt)
          )
        )
    ),
    ...params.items.map((item) =>
      buildRollupUpsert(db, params.workspaceId, params.businessDate, item, params.now)
    ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId))
  ]

  if (params.stockDeductions.length > 0) {
    stmts.push(
      db.insert(stockMovements).values(
        params.stockDeductions.map((ded) => ({
          workspaceId: params.workspaceId,
          productId: ded.productId,
          movementType: ded.movementType,
          qtyDelta: ded.qtyDelta,
          qtyAfter: ded.qtyAfter,
          referenceType: 'pos_transaction',
          referenceId: params.txId,
          actorId: params.cashierId,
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
          totalOrdersCount: sql`${customers.totalOrdersCount} + 1`,
          totalSpentIdr: sql`${customers.totalSpentIdr} + ${params.totalIdr}`,
          lastTransactionAt: params.now,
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
