import 'server-only'
import {
  and,
  count,
  countDistinct,
  eq,
  exists,
  gt,
  gte,
  inArray,
  isNull,
  sql,
  type SQL
} from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { AppDatabase } from '@/server/db/client'
import {
  aiAgentRuns,
  aiChatMessages,
  dailySalesRollups,
  products,
  systemErrorEvents,
  user,
  workspaces
} from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'

const DAY_MS = 86_400_000
const WIB_OFFSET_SECONDS = 7 * 3600

function wibDate(column: SQLiteColumn): SQL<string> {
  return sql<string>`date(${column} / 1000 + ${WIB_OFFSET_SECONDS}, 'unixepoch')`
}

function countSince(column: SQLiteColumn, since: Date): SQL<number> {
  return sql<number>`coalesce(sum(case when ${column} >= ${since.getTime()} then 1 else 0 end), 0)`
}

export async function loadOverviewNumbers(db: AppDatabase, now: Date, today: string) {
  const dayAgo = new Date(now.getTime() - DAY_MS)
  const twoDaysAgo = new Date(now.getTime() - 2 * DAY_MS)
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS)
  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS)
  const lastWeekDay = addDaysToDateKey(today, -7)

  const [sellingRows, storeRows, newStoreRows, newUserRows, runRows, errorRows] = await db.batch([
    db
      .select({
        date: dailySalesRollups.businessDate,
        stores: countDistinct(dailySalesRollups.workspaceId)
      })
      .from(dailySalesRollups)
      .where(
        and(
          inArray(dailySalesRollups.businessDate, [today, lastWeekDay]),
          gt(dailySalesRollups.txCount, 0)
        )
      )
      .groupBy(dailySalesRollups.businessDate),
    db
      .select({ total: count() })
      .from(workspaces)
      .where(and(eq(workspaces.status, 'active'), isNull(workspaces.deletedAt))),
    db
      .select({ total: count(), recent: countSince(workspaces.createdAt, weekAgo) })
      .from(workspaces)
      .where(and(gte(workspaces.createdAt, twoWeeksAgo), isNull(workspaces.deletedAt))),
    db
      .select({ total: count(), recent: countSince(user.createdAt, weekAgo) })
      .from(user)
      .where(and(gte(user.createdAt, twoWeeksAgo), isNull(user.deletedAt))),
    db
      .select({ status: aiAgentRuns.status, total: count() })
      .from(aiAgentRuns)
      .where(
        and(
          gte(aiAgentRuns.createdAt, dayAgo),
          inArray(aiAgentRuns.status, ['completed', 'failed'])
        )
      )
      .groupBy(aiAgentRuns.status),
    db
      .select({
        total: sql<number>`coalesce(sum(${systemErrorEvents.occurrenceCount}), 0)`,
        recent: sql<number>`coalesce(sum(case when ${systemErrorEvents.occurredAt} >= ${dayAgo.getTime()} then ${systemErrorEvents.occurrenceCount} else 0 end), 0)`
      })
      .from(systemErrorEvents)
      .where(gte(systemErrorEvents.occurredAt, twoDaysAgo))
  ])

  const selling = new Map(sellingRows.map((row) => [row.date, row.stores]))
  const runs = new Map(runRows.map((row) => [row.status, row.total]))
  const failed = runs.get('failed') ?? 0
  const newStores = newStoreRows[0] ?? { total: 0, recent: 0 }
  const newUsers = newUserRows[0] ?? { total: 0, recent: 0 }
  const errors = errorRows[0] ?? { total: 0, recent: 0 }
  return {
    storesSelling: selling.get(today) ?? 0,
    storesSellingLastWeek: selling.get(lastWeekDay) ?? 0,
    activeStores: storeRows[0]?.total ?? 0,
    newStores7d: newStores.recent,
    newStoresPrevious7d: newStores.total - newStores.recent,
    newUsers7d: newUsers.recent,
    newUsersPrevious7d: newUsers.total - newUsers.recent,
    aiFinished24h: (runs.get('completed') ?? 0) + failed,
    aiFailed24h: failed,
    errors24h: errors.recent,
    errorsPrevious24h: errors.total - errors.recent
  }
}

export async function loadTrendRows(db: AppDatabase, fromDate: string) {
  const since = new Date(`${fromDate}T00:00:00+07:00`)
  const runDate = wibDate(aiAgentRuns.createdAt)
  const chatDate = wibDate(aiChatMessages.createdAt)
  const storeDate = wibDate(workspaces.createdAt)
  const errorDate = wibDate(systemErrorEvents.occurredAt)

  const [selling, newStores, runs, chatTokens, errors] = await db.batch([
    db
      .select({
        date: dailySalesRollups.businessDate,
        value: countDistinct(dailySalesRollups.workspaceId)
      })
      .from(dailySalesRollups)
      .where(and(gte(dailySalesRollups.businessDate, fromDate), gt(dailySalesRollups.txCount, 0)))
      .groupBy(dailySalesRollups.businessDate),
    db
      .select({ date: storeDate, value: count() })
      .from(workspaces)
      .where(and(gte(workspaces.createdAt, since), isNull(workspaces.deletedAt)))
      .groupBy(storeDate),
    db
      .select({
        date: runDate,
        completed: sql<number>`sum(case when ${aiAgentRuns.status} = 'completed' then 1 else 0 end)`,
        failed: sql<number>`sum(case when ${aiAgentRuns.status} = 'failed' then 1 else 0 end)`,
        tokens: sql<number>`sum(${aiAgentRuns.inputTokens} + ${aiAgentRuns.outputTokens})`
      })
      .from(aiAgentRuns)
      .where(gte(aiAgentRuns.createdAt, since))
      .groupBy(runDate),
    db
      .select({
        date: chatDate,
        value: sql<number>`sum(${aiChatMessages.inputTokens} + ${aiChatMessages.outputTokens})`
      })
      .from(aiChatMessages)
      .where(and(gte(aiChatMessages.createdAt, since), sql`${aiChatMessages.modelId} IS NOT NULL`))
      .groupBy(chatDate),
    db
      .select({
        date: errorDate,
        value: sql<number>`sum(${systemErrorEvents.occurrenceCount})`
      })
      .from(systemErrorEvents)
      .where(gte(systemErrorEvents.occurredAt, since))
      .groupBy(errorDate)
  ])
  return { selling, newStores, runs, chatTokens, errors }
}

export async function loadStoreJourney(db: AppDatabase, today: string) {
  const hasMenu = exists(
    db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.workspaceId, workspaces.id), isNull(products.deletedAt)))
  )
  const saleSince = (fromDate?: string) =>
    exists(
      db
        .select({ id: dailySalesRollups.id })
        .from(dailySalesRollups)
        .where(
          and(
            eq(dailySalesRollups.workspaceId, workspaces.id),
            gt(dailySalesRollups.txCount, 0),
            fromDate ? gte(dailySalesRollups.businessDate, fromDate) : undefined
          )
        )
    )
  const tally = (condition: SQL) =>
    sql<number>`coalesce(sum(case when ${condition} then 1 else 0 end), 0)`
  const rows = await db
    .select({
      registered: count(),
      withMenu: tally(hasMenu),
      withSale: tally(sql`${hasMenu} and ${saleSince()}`),
      sellingLast7Days: tally(sql`${hasMenu} and ${saleSince(addDaysToDateKey(today, -6))}`)
    })
    .from(workspaces)
    .where(isNull(workspaces.deletedAt))
  return rows[0] ?? { registered: 0, withMenu: 0, withSale: 0, sellingLast7Days: 0 }
}
