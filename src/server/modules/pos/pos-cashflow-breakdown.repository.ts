import 'server-only'
import { and, count, desc, eq, gte, isNull, lt, sql, sum, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { AppDatabase } from '@/server/db/client'
import { cashflowEntries, posTransactions } from '@/server/db/schema'
import type { CashflowCategory, PosPaymentMethod } from '@/shared/enums'
import type { CashflowWindow } from './pos-cashflow-breakdown.types'

type Bounds = Pick<CashflowWindow, 'since' | 'until' | 'offsetMs'>

function bucketSql(column: SQLiteColumn, offsetMs: number, granularity: 'day' | 'month') {
  const format = sql.raw(granularity === 'day' ? `'%Y-%m-%d'` : `'%Y-%m-01'`)
  const offset = sql.raw(String(Math.trunc(offsetMs / 1000)))
  return sql<string>`strftime(${format}, ${column} / 1000 + ${offset}, 'unixepoch')`
}

function within(column: SQLiteColumn, { since, until }: Bounds): SQL[] {
  return [since ? gte(column, since) : null, until ? lt(column, until) : null].filter(
    (condition): condition is SQL => condition !== null
  )
}

function completedSales(workspaceId: string, bounds: Bounds, extra?: SQL) {
  return and(
    eq(posTransactions.workspaceId, workspaceId),
    eq(posTransactions.status, 'completed'),
    isNull(posTransactions.deletedAt),
    ...within(posTransactions.transactedAt, bounds),
    extra
  )
}

function activeEntries(workspaceId: string, bounds: Bounds, extra?: SQL) {
  return and(
    eq(cashflowEntries.workspaceId, workspaceId),
    isNull(cashflowEntries.deletedAt),
    ...within(cashflowEntries.occurredAt, bounds),
    extra
  )
}

export async function listSalesFlow(
  db: AppDatabase,
  workspaceId: string,
  bounds: Bounds,
  granularity: 'day' | 'month',
  paymentMethod?: PosPaymentMethod
) {
  const date = bucketSql(posTransactions.transactedAt, bounds.offsetMs, granularity)
  const method = paymentMethod ? eq(posTransactions.paymentMethod, paymentMethod) : undefined
  return db
    .select({ date, inflowIdr: sum(posTransactions.totalIdr).mapWith(Number) })
    .from(posTransactions)
    .where(completedSales(workspaceId, bounds, method))
    .groupBy(date)
}

export async function listEntryFlow(
  db: AppDatabase,
  workspaceId: string,
  bounds: Bounds,
  granularity: 'day' | 'month',
  category?: CashflowCategory
) {
  const date = bucketSql(cashflowEntries.occurredAt, bounds.offsetMs, granularity)
  const onlyCategory = category
    ? and(eq(cashflowEntries.entryType, 'expense'), eq(cashflowEntries.category, category))
    : undefined
  return db
    .select({
      date,
      entryType: cashflowEntries.entryType,
      amountIdr: sum(cashflowEntries.amountIdr).mapWith(Number)
    })
    .from(cashflowEntries)
    .where(activeEntries(workspaceId, bounds, onlyCategory))
    .groupBy(date, cashflowEntries.entryType)
}

export async function listExpenseByCategory(db: AppDatabase, workspaceId: string, bounds: Bounds) {
  const amount = sum(cashflowEntries.amountIdr).mapWith(Number)
  return db
    .select({ category: cashflowEntries.category, amountIdr: amount })
    .from(cashflowEntries)
    .where(activeEntries(workspaceId, bounds, eq(cashflowEntries.entryType, 'expense')))
    .groupBy(cashflowEntries.category)
    .orderBy(desc(amount))
}

export async function listSalesByPaymentMethod(
  db: AppDatabase,
  workspaceId: string,
  bounds: Bounds
) {
  const amount = sum(posTransactions.totalIdr).mapWith(Number)
  return db
    .select({
      paymentMethod: posTransactions.paymentMethod,
      amountIdr: amount,
      transactions: count()
    })
    .from(posTransactions)
    .where(completedSales(workspaceId, bounds))
    .groupBy(posTransactions.paymentMethod)
    .orderBy(desc(amount))
}
