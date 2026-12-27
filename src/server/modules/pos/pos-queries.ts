import 'server-only'
import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  customers,
  posTransactionItems,
  posTransactions,
  productIngredients,
  products,
  promoItems,
  promos,
  workspaces
} from '@/server/db/schema'
import type { PosFulfillmentStatus, PosTransactionStatus } from '@/shared/enums'
import type { PosChargeRates } from '@/shared/pos-totals'
import { TX_FIELDS } from './pos-tx-fields'

export async function listTransactionsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    likePattern?: string | null
    status?: PosTransactionStatus
    fulfillmentStatus?: PosFulfillmentStatus
    shiftId?: string
    cursorTransactedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(posTransactions.workspaceId, params.workspaceId),
    isNull(posTransactions.deletedAt)
  ]
  if (params.likePattern) {
    const searchFilter = or(
      sql`${posTransactions.receiptNo} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${posTransactions.customerNameSnapshot} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`CAST(${posTransactions.queueNumber} AS TEXT) LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${posTransactions.notes} LIKE ${params.likePattern} ESCAPE '\\'`
    )
    if (searchFilter) conditions.push(searchFilter)
  }
  if (params.status) {
    conditions.push(eq(posTransactions.status, params.status))
  }
  if (params.fulfillmentStatus) {
    conditions.push(eq(posTransactions.fulfillmentStatus, params.fulfillmentStatus))
  }
  if (params.shiftId) {
    conditions.push(eq(posTransactions.shiftId, params.shiftId))
  }
  if (params.cursorTransactedAt && params.cursorId) {
    const f = or(
      lt(posTransactions.transactedAt, params.cursorTransactedAt),
      and(
        eq(posTransactions.transactedAt, params.cursorTransactedAt),
        lt(posTransactions.id, params.cursorId)
      )
    )
    if (f) {
      conditions.push(f)
    }
  }
  return db
    .select(TX_FIELDS)
    .from(posTransactions)
    .where(and(...conditions))
    .orderBy(desc(posTransactions.transactedAt), desc(posTransactions.id))
    .limit(params.limit + 1)
}

export async function findTransactionById(db: AppDatabase, workspaceId: string, txId: string) {
  const rows = await db
    .select(TX_FIELDS)
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.id, txId),
        eq(posTransactions.workspaceId, workspaceId),
        isNull(posTransactions.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findTransactionByIdempotencyKey(
  db: AppDatabase,
  workspaceId: string,
  idempotencyKey: string
) {
  const rows = await db
    .select(TX_FIELDS)
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.idempotencyKey, idempotencyKey),
        isNull(posTransactions.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function listTransactionItemsForOrders(
  db: AppDatabase,
  workspaceId: string,
  txIds: string[]
) {
  if (txIds.length === 0) {
    return []
  }
  return db
    .select({
      id: posTransactionItems.id,
      transactionId: posTransactionItems.transactionId,
      productId: posTransactionItems.productId,
      productNameSnapshot: posTransactionItems.productNameSnapshot,
      productCategory: products.category,
      optionsJson: posTransactionItems.optionsJson,
      note: posTransactionItems.note,
      qty: posTransactionItems.qty,
      unitPriceIdr: posTransactionItems.unitPriceIdr,
      unitCostIdr: posTransactionItems.unitCostIdr,
      discountIdr: posTransactionItems.discountIdr,
      lineTotalIdr: posTransactionItems.lineTotalIdr
    })
    .from(posTransactionItems)
    .leftJoin(products, eq(posTransactionItems.productId, products.id))
    .where(
      and(
        eq(posTransactionItems.workspaceId, workspaceId),
        inIds(posTransactionItems.transactionId, txIds)
      )
    )
}

export async function findWorkspaceTimezone(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({ timezone: workspaces.timezone })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1)
  return rows[0]?.timezone
}

export async function findWorkspaceChargeRates(
  db: AppDatabase,
  workspaceId: string
): Promise<PosChargeRates | null> {
  const rows = await db
    .select({ taxRateBps: workspaces.taxRateBps, serviceRateBps: workspaces.serviceRateBps })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

function selectCheckoutIngredients(db: AppDatabase, workspaceId: string, productIds: string[]) {
  return db
    .select({
      productId: productIngredients.productId,
      ingredientId: productIngredients.ingredientId,
      qtyRequired: productIngredients.qtyRequired,
      ingredientName: products.name,
      ingredientUnit: products.unit,
      ingredientStockQty: products.stockQty,
      ingredientMinStock: products.minStockThreshold
    })
    .from(productIngredients)
    .innerJoin(products, eq(productIngredients.ingredientId, products.id))
    .where(
      and(
        eq(productIngredients.workspaceId, workspaceId),
        inIds(productIngredients.productId, productIds),
        isNull(productIngredients.deletedAt),
        isNull(products.deletedAt)
      )
    )
}

export async function loadCheckoutContext(
  db: AppDatabase,
  params: {
    workspaceId: string
    productIds: string[]
    promoId?: string | null
    customerId?: string | null
  }
) {
  const [wsRows, prodRows, ingRows, promoRows, promoItemRows, custRows] = await Promise.all([
    db
      .select({
        timezone: workspaces.timezone,
        taxRateBps: workspaces.taxRateBps,
        serviceRateBps: workspaces.serviceRateBps
      })
      .from(workspaces)
      .where(and(eq(workspaces.id, params.workspaceId), isNull(workspaces.deletedAt)))
      .limit(1),
    db
      .select({
        id: products.id,
        name: products.name,
        itemType: products.itemType,
        requiresKitchen: products.requiresKitchen,
        sellPriceIdr: products.sellPriceIdr,
        costPriceIdr: products.costPriceIdr,
        unit: products.unit,
        stockQty: products.stockQty,
        minStockThreshold: products.minStockThreshold,
        isActive: products.isActive,
        archivedAt: products.archivedAt
      })
      .from(products)
      .where(
        and(
          eq(products.workspaceId, params.workspaceId),
          inIds(products.id, params.productIds),
          isNull(products.deletedAt)
        )
      ),
    selectCheckoutIngredients(db, params.workspaceId, params.productIds),
    params.promoId
      ? db
          .select({
            id: promos.id,
            promoType: promos.promoType,
            discountValue: promos.discountValue,
            minPurchaseIdr: promos.minPurchaseIdr,
            startsAt: promos.startsAt,
            endsAt: promos.endsAt,
            isActive: promos.isActive
          })
          .from(promos)
          .where(
            and(
              eq(promos.id, params.promoId),
              eq(promos.workspaceId, params.workspaceId),
              isNull(promos.archivedAt),
              isNull(promos.deletedAt)
            )
          )
          .limit(1)
      : Promise.resolve([]),
    params.promoId
      ? db
          .select({ productId: promoItems.productId, requiredQty: promoItems.requiredQty })
          .from(promoItems)
          .where(
            and(
              eq(promoItems.workspaceId, params.workspaceId),
              eq(promoItems.promoId, params.promoId),
              isNull(promoItems.deletedAt)
            )
          )
      : Promise.resolve([]),
    params.customerId
      ? db
          .select({ id: customers.id, fullName: customers.fullName })
          .from(customers)
          .where(
            and(
              eq(customers.id, params.customerId),
              eq(customers.workspaceId, params.workspaceId),
              isNull(customers.deletedAt)
            )
          )
          .limit(1)
      : Promise.resolve([])
  ])

  return {
    timezone: wsRows[0]?.timezone ?? 'Asia/Jakarta',
    taxRateBps: wsRows[0]?.taxRateBps ?? 0,
    serviceRateBps: wsRows[0]?.serviceRateBps ?? 0,
    products: prodRows,
    ingredients: ingRows,
    promo: (promoRows[0] ?? null) as (typeof promoRows)[number] | null,
    promoItems: promoItemRows,
    customerExists: Boolean(custRows[0]),
    customerName: (custRows[0]?.fullName ?? null) as string | null
  }
}
