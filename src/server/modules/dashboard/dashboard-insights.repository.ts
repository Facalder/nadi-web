import 'server-only'
import { and, asc, between, count, desc, eq, gte, isNull, lt, sql, sum } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  dailySalesRollups,
  posTransactionItems,
  posTransactions,
  products
} from '@/server/db/schema'
import type { SalesInsightFilters } from './dashboard-insights.types'

type DateRange = { from: string; to: string }

function rollupConditions(workspaceId: string, range: DateRange, filters: SalesInsightFilters) {
  return and(
    eq(dailySalesRollups.workspaceId, workspaceId),
    between(dailySalesRollups.businessDate, range.from, range.to),
    filters.productId ? eq(dailySalesRollups.productId, filters.productId) : undefined,
    filters.category ? eq(products.category, filters.category) : undefined
  )
}

export async function listDailySales(
  db: AppDatabase,
  workspaceId: string,
  range: DateRange,
  filters: SalesInsightFilters = {}
) {
  return db
    .select({
      date: dailySalesRollups.businessDate,
      revenueIdr: sum(dailySalesRollups.netRevenueIdr).mapWith(Number),
      units: sum(dailySalesRollups.unitsSold).mapWith(Number)
    })
    .from(dailySalesRollups)
    .innerJoin(products, eq(products.id, dailySalesRollups.productId))
    .where(rollupConditions(workspaceId, range, filters))
    .groupBy(dailySalesRollups.businessDate)
    .orderBy(asc(dailySalesRollups.businessDate))
}

export async function listTopMenus(
  db: AppDatabase,
  workspaceId: string,
  range: DateRange,
  category: string | undefined,
  limit: number
) {
  const revenue = sum(dailySalesRollups.netRevenueIdr).mapWith(Number)
  return db
    .select({
      productId: products.id,
      name: products.name,
      units: sum(dailySalesRollups.unitsSold).mapWith(Number),
      revenueIdr: revenue,
      cogsIdr: sum(dailySalesRollups.cogsIdr).mapWith(Number)
    })
    .from(dailySalesRollups)
    .innerJoin(products, eq(products.id, dailySalesRollups.productId))
    .where(rollupConditions(workspaceId, range, { category }))
    .groupBy(products.id, products.name)
    .having(sql`${sum(dailySalesRollups.unitsSold)} > 0`)
    .orderBy(desc(revenue), asc(products.name))
    .limit(limit)
}

export async function listSoldCategories(db: AppDatabase, workspaceId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ category: products.category })
    .from(dailySalesRollups)
    .innerJoin(products, eq(products.id, dailySalesRollups.productId))
    .where(eq(dailySalesRollups.workspaceId, workspaceId))
    .orderBy(asc(products.category))
  return rows.map((row) => row.category)
}

export async function hasAnyRollup(db: AppDatabase, workspaceId: string): Promise<boolean> {
  const rows = await db
    .select({ date: dailySalesRollups.businessDate })
    .from(dailySalesRollups)
    .where(eq(dailySalesRollups.workspaceId, workspaceId))
    .limit(1)
  return rows.length > 0
}

export async function findMenuName(db: AppDatabase, workspaceId: string, productId: string) {
  const rows = await db
    .select({ productId: products.id, name: products.name })
    .from(products)
    .where(and(eq(products.workspaceId, workspaceId), eq(products.id, productId)))
    .limit(1)
  return rows[0]
}

function containsMenu(filters: SalesInsightFilters) {
  if (!filters.productId && !filters.category) return undefined
  const byProduct = filters.productId
    ? sql` AND ${posTransactionItems.productId} = ${filters.productId}`
    : sql``
  const byCategory = filters.category ? sql` AND ${products.category} = ${filters.category}` : sql``
  return sql`EXISTS (
    SELECT 1 FROM ${posTransactionItems}
    INNER JOIN ${products} ON ${products.id} = ${posTransactionItems.productId}
    WHERE ${posTransactionItems.workspaceId} = ${posTransactions.workspaceId}
      AND ${posTransactionItems.transactionId} = ${posTransactions.id}${byProduct}${byCategory}
  )`
}

export async function listHourlySales(
  db: AppDatabase,
  workspaceId: string,
  window: { since: Date; until: Date; offsetSeconds: number },
  filters: SalesInsightFilters
) {
  const localTime = sql`${posTransactions.transactedAt} / 1000 + ${window.offsetSeconds}`
  const date = sql<string>`strftime('%Y-%m-%d', ${localTime}, 'unixepoch')`
  const hour = sql<number>`cast(strftime('%H', ${localTime}, 'unixepoch') as integer)`
  return db
    .select({ date, hour, transactions: count() })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.status, 'completed'),
        eq(posTransactions.entrySource, 'pos_local'),
        isNull(posTransactions.deletedAt),
        gte(posTransactions.transactedAt, window.since),
        lt(posTransactions.transactedAt, window.until),
        containsMenu(filters)
      )
    )
    .groupBy(date, hour)
}
