import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  customers,
  posTransactionItems,
  posTransactions,
  products,
  stockMovements,
  workspaceAiPolicies
} from '@/server/db/schema'
import { buildStockGuard } from '@/server/db/stock-guard'
import type {
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  StockMovementType
} from '@/shared/enums'
import type { MenuOptionSnapshot } from '@/shared/menu-options'
import { buildRollupUpsert, sumLinesByProduct, type SoldLine } from './pos-rollups'
import { buildOpenShiftGuard } from './pos-shift-cash'

type CheckoutItem = SoldLine & {
  productNameSnapshot: string
  options: MenuOptionSnapshot[]
  note: string | null
}

type CheckoutBatchParams = {
  txId: string
  workspaceId: string
  shiftId: string | null
  receiptNo: string
  queueNumber: number
  cashierId: string
  customerId: string | null
  customerNameSnapshot: string | null
  appliedPromoId: string | null
  orderType: PosOrderType
  tableLabel: string | null
  fulfillmentStatus: PosFulfillmentStatus
  paymentMethod: PosPaymentMethod
  paymentReference: string | null
  subtotalIdr: number
  discountIdr: number
  serviceIdr: number
  taxIdr: number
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
      queueNumber: params.queueNumber,
      businessDate: params.businessDate,
      cashierId: params.cashierId,
      customerId: params.customerId,
      customerNameSnapshot: params.customerNameSnapshot,
      appliedPromoId: params.appliedPromoId,
      orderType: params.orderType,
      tableLabel: params.tableLabel,
      fulfillmentStatus: params.fulfillmentStatus,
      paymentMethod: params.paymentMethod,
      paymentReference: params.paymentReference,
      subtotalIdr: params.subtotalIdr,
      discountIdr: params.discountIdr,
      serviceIdr: params.serviceIdr,
      taxIdr: params.taxIdr,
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
    ...buildInsertStatements(
      db,
      posTransactionItems,
      params.items.map((item) => ({
        workspaceId: params.workspaceId,
        transactionId: params.txId,
        productId: item.productId,
        productNameSnapshot: item.productNameSnapshot,
        optionsJson: item.options.length > 0 ? item.options : null,
        note: item.note,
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
    ...(params.shiftId ? [buildOpenShiftGuard(db, params.workspaceId, params.shiftId)] : []),
    ...params.stockDeductions
      .filter((ded) => ded.qtyDelta < 0)
      .map((ded) => buildStockGuard(db, params.workspaceId, ded.productId, -ded.qtyDelta)),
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
    ...sumLinesByProduct(params.items).map((item) =>
      buildRollupUpsert(db, params.workspaceId, params.businessDate, item, params.now)
    ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId))
  ]

  if (params.stockDeductions.length > 0) {
    stmts.push(
      ...buildInsertStatements(
        db,
        stockMovements,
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
