import 'server-only'
import {
  and,
  between,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  max,
  min,
  notExists,
  sql
} from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiAgentRuns,
  aiChatMessages,
  dailySalesRollups,
  dataImports,
  posTransactions,
  products,
  systemCronRuns,
  systemErrorEvents,
  workspaceAiPolicies,
  workspaces
} from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { WATCH_LIMITS } from '@/shared/monitoring-labels'
import type { StoreSignals, SystemSignals, TokenSignals } from './monitoring.types'

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
const SALES_LOOKBACK_DAYS = 30
const MAX_EMPTY_STORES = 200
const MAX_STOPPED_STORES = 80
const CRON_SAMPLE_SIZE = 15

function before(now: Date, durationMs: number): Date {
  return new Date(now.getTime() - durationMs)
}

const activeWorkspace = and(eq(workspaces.status, 'active'), isNull(workspaces.deletedAt))
const storeColumns = { workspaceId: workspaces.id, workspaceName: workspaces.name }

export async function loadStoreSignals(
  db: AppDatabase,
  now: Date,
  today: string
): Promise<StoreSignals> {
  const dayAgo = before(now, DAY_MS)
  const failedRun = eq(aiAgentRuns.status, 'failed')
  const completedRun = eq(aiAgentRuns.status, 'completed')
  const lastSaleDate = max(dailySalesRollups.businessDate)

  const [withoutMenu, voids, stoppedCandidates, aiRunRows, importRows] = await db.batch([
    db
      .select({ ...storeColumns, createdAt: workspaces.createdAt })
      .from(workspaces)
      .where(
        and(
          activeWorkspace,
          between(
            workspaces.createdAt,
            before(now, WATCH_LIMITS.newStoreMaxDays * DAY_MS),
            before(now, WATCH_LIMITS.newStoreMinDays * DAY_MS)
          ),
          notExists(
            db
              .select({ id: products.id })
              .from(products)
              .where(and(eq(products.workspaceId, workspaces.id), isNull(products.deletedAt)))
          )
        )
      )
      .orderBy(desc(workspaces.createdAt))
      .limit(MAX_EMPTY_STORES),
    db
      .select({
        ...storeColumns,
        total: count(),
        voided: sql<number>`sum(case when ${posTransactions.status} = 'voided' then 1 else 0 end)`
      })
      .from(workspaces)
      .innerJoin(
        posTransactions,
        and(
          eq(posTransactions.workspaceId, workspaces.id),
          inArray(posTransactions.status, ['completed', 'voided']),
          gte(posTransactions.transactedAt, before(now, 7 * DAY_MS)),
          isNull(posTransactions.deletedAt)
        )
      )
      .where(activeWorkspace)
      .groupBy(workspaces.id)
      .having(gte(count(), WATCH_LIMITS.voidMinTransactions)),
    db
      .select({ ...storeColumns, lastSaleDate: lastSaleDate.mapWith(String) })
      .from(dailySalesRollups)
      .innerJoin(workspaces, eq(dailySalesRollups.workspaceId, workspaces.id))
      .where(
        and(
          activeWorkspace,
          gte(dailySalesRollups.businessDate, addDaysToDateKey(today, -SALES_LOOKBACK_DAYS)),
          gt(dailySalesRollups.txCount, 0)
        )
      )
      .groupBy(workspaces.id)
      .having(lt(lastSaleDate, addDaysToDateKey(today, -WATCH_LIMITS.salesStoppedDays)))
      .orderBy(desc(lastSaleDate))
      .limit(MAX_STOPPED_STORES),
    db
      .select({
        ...storeColumns,
        failed: sql<number>`sum(case when ${failedRun} then 1 else 0 end)`,
        completed: sql<number>`sum(case when ${completedRun} then 1 else 0 end)`,
        lastFailedAt: sql<
          number | null
        >`max(case when ${failedRun} then ${aiAgentRuns.createdAt} end)`,
        lastCompletedAt: sql<
          number | null
        >`max(case when ${completedRun} then ${aiAgentRuns.createdAt} end)`
      })
      .from(aiAgentRuns)
      .innerJoin(workspaces, eq(aiAgentRuns.workspaceId, workspaces.id))
      .where(and(activeWorkspace, gte(aiAgentRuns.createdAt, dayAgo)))
      .groupBy(workspaces.id),
    db
      .select({
        ...storeColumns,
        failed: sql<number>`sum(case when ${dataImports.status} = 'failed' then 1 else 0 end)`,
        committed: sql<number>`sum(case when ${dataImports.status} = 'committed' then 1 else 0 end)`
      })
      .from(dataImports)
      .innerJoin(workspaces, eq(dataImports.workspaceId, workspaces.id))
      .where(
        and(activeWorkspace, gte(dataImports.createdAt, dayAgo), isNull(dataImports.deletedAt))
      )
      .groupBy(workspaces.id)
  ])

  return {
    withoutMenu,
    voids,
    salesStopped: await attachSellingDays(db, stoppedCandidates),
    aiRuns: aiRunRows,
    imports: importRows
  }
}

async function attachSellingDays(
  db: AppDatabase,
  candidates: Array<{ workspaceId: string; workspaceName: string; lastSaleDate: string }>
): Promise<StoreSignals['salesStopped']> {
  if (candidates.length === 0) return []
  const lastSale = db
    .select({
      workspaceId: dailySalesRollups.workspaceId,
      lastDate: max(dailySalesRollups.businessDate).as('last_date')
    })
    .from(dailySalesRollups)
    .where(
      and(
        inArray(
          dailySalesRollups.workspaceId,
          candidates.map((item) => item.workspaceId)
        ),
        gt(dailySalesRollups.txCount, 0)
      )
    )
    .groupBy(dailySalesRollups.workspaceId)
    .as('last_sale')
  const rows = await db
    .select({
      workspaceId: dailySalesRollups.workspaceId,
      sellingDays: countDistinct(dailySalesRollups.businessDate)
    })
    .from(dailySalesRollups)
    .innerJoin(lastSale, eq(lastSale.workspaceId, dailySalesRollups.workspaceId))
    .where(
      and(
        gt(dailySalesRollups.txCount, 0),
        sql`${dailySalesRollups.businessDate} > date(${lastSale.lastDate}, ${`-${WATCH_LIMITS.salesHistoryDays} days`})`
      )
    )
    .groupBy(dailySalesRollups.workspaceId)
  const daysByStore = new Map(rows.map((row) => [row.workspaceId, row.sellingDays]))
  return candidates.map((item) => ({
    ...item,
    sellingDays: daysByStore.get(item.workspaceId) ?? 0
  }))
}

export async function loadSystemSignals(db: AppDatabase, now: Date): Promise<SystemSignals> {
  const hourAgo = before(now, HOUR_MS)
  const errorWindow = before(now, WATCH_LIMITS.apiErrorWindowMinutes * MINUTE_MS).getTime()
  const occurrences = systemErrorEvents.occurrenceCount

  const [cronRuns, errors, runRows, backlogRows] = await db.batch([
    db
      .select({
        status: systemCronRuns.status,
        startedAt: systemCronRuns.startedAt,
        errorCode: systemCronRuns.errorCode
      })
      .from(systemCronRuns)
      .orderBy(desc(systemCronRuns.startedAt))
      .limit(CRON_SAMPLE_SIZE),
    db
      .select({
        source: systemErrorEvents.source,
        code: systemErrorEvents.code,
        routePattern: systemErrorEvents.routePattern,
        recentCount: sql<number>`sum(case when ${systemErrorEvents.occurredAt} >= ${errorWindow} then ${occurrences} else 0 end)`,
        hourCount: sql<number>`sum(${occurrences})`
      })
      .from(systemErrorEvents)
      .where(gte(systemErrorEvents.occurredAt, hourAgo))
      .groupBy(systemErrorEvents.source, systemErrorEvents.code, systemErrorEvents.routePattern)
      .orderBy(desc(sql`sum(${occurrences})`))
      .limit(100),
    db
      .select({ status: aiAgentRuns.status, total: count() })
      .from(aiAgentRuns)
      .where(
        and(
          gte(aiAgentRuns.createdAt, hourAgo),
          inArray(aiAgentRuns.status, ['completed', 'failed'])
        )
      )
      .groupBy(aiAgentRuns.status),
    db
      .select({
        stores: count(),
        oldestDueAt: sql<number | null>`${min(workspaceAiPolicies.nextScheduledScanAt)}`
      })
      .from(workspaceAiPolicies)
      .innerJoin(workspaces, eq(workspaceAiPolicies.workspaceId, workspaces.id))
      .where(
        and(
          activeWorkspace,
          eq(workspaceAiPolicies.proactiveScanEnabled, true),
          eq(workspaceAiPolicies.killSwitchActive, false),
          lt(
            workspaceAiPolicies.nextScheduledScanAt,
            before(now, WATCH_LIMITS.backlogMinutes * MINUTE_MS)
          )
        )
      )
  ])

  const totals = new Map(runRows.map((row) => [row.status, row.total]))
  return {
    cronRuns,
    errors,
    aiRuns: { completed: totals.get('completed') ?? 0, failed: totals.get('failed') ?? 0 },
    backlog: backlogRows[0] ?? { stores: 0, oldestDueAt: null }
  }
}

export async function loadTokenSignals(db: AppDatabase, now: Date): Promise<TokenSignals> {
  const dayAgo = before(now, DAY_MS)
  const eightDaysAgo = before(now, 8 * DAY_MS)
  const [runRows, chatRows] = await db.batch([
    db
      .select({
        last24h: sql<number>`coalesce(sum(case when ${aiAgentRuns.createdAt} >= ${dayAgo.getTime()} then ${aiAgentRuns.inputTokens} + ${aiAgentRuns.outputTokens} else 0 end), 0)`,
        total: sql<number>`coalesce(sum(${aiAgentRuns.inputTokens} + ${aiAgentRuns.outputTokens}), 0)`
      })
      .from(aiAgentRuns)
      .where(gte(aiAgentRuns.createdAt, eightDaysAgo)),
    db
      .select({
        last24h: sql<number>`coalesce(sum(case when ${aiChatMessages.createdAt} >= ${dayAgo.getTime()} then ${aiChatMessages.inputTokens} + ${aiChatMessages.outputTokens} else 0 end), 0)`,
        total: sql<number>`coalesce(sum(${aiChatMessages.inputTokens} + ${aiChatMessages.outputTokens}), 0)`
      })
      .from(aiChatMessages)
      .where(
        and(gte(aiChatMessages.createdAt, eightDaysAgo), sql`${aiChatMessages.modelId} IS NOT NULL`)
      )
  ])
  const rows = [...runRows, ...chatRows]
  const last24h = rows.reduce((sum, row) => sum + row.last24h, 0)
  const total = rows.reduce((sum, row) => sum + row.total, 0)
  return { last24h, previous7d: total - last24h }
}
