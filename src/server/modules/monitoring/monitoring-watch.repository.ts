import 'server-only'
import { and, desc, eq, isNotNull, isNull, lt, max, ne, or, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import {
  platformIncidentReceipts,
  platformIncidents,
  platformWatchRuns,
  user
} from '@/server/db/schema'
import type {
  AnalysisSource,
  WatchAiStatus,
  WatchRunStatus,
  WatchTrigger
} from '@/shared/monitoring-schemas'
import type { AdminRecipient, AlertCandidate } from './monitoring.types'

const MAX_ADMIN_RECIPIENTS = 20

export async function claimWatchRun(
  db: AppDatabase,
  params: { slotKey: string; trigger: WatchTrigger; storesChecked: boolean; now: Date }
): Promise<string | null> {
  const rows = await db
    .insert(platformWatchRuns)
    .values({
      id: crypto.randomUUID(),
      slotKey: params.slotKey,
      trigger: params.trigger,
      storesChecked: params.storesChecked,
      startedAt: params.now
    })
    .onConflictDoNothing()
    .returning({ id: platformWatchRuns.id })
  return rows[0]?.id ?? null
}

export async function finishWatchRun(
  db: AppDatabase,
  runId: string,
  values: {
    status: WatchRunStatus
    openedCount?: number
    resolvedCount?: number
    activeCount?: number
    emailsSentCount?: number
    aiStatus?: WatchAiStatus
    modelId?: string | null
    inputTokens?: number
    outputTokens?: number
    summary?: string | null
    summarySource?: AnalysisSource | null
    errorCode?: string | null
    completedAt: Date
  }
): Promise<void> {
  await db.update(platformWatchRuns).set(values).where(eq(platformWatchRuns.id, runId))
}

export async function findLastStoreCheckAt(db: AppDatabase): Promise<Date | null> {
  const rows = await db
    .select({ startedAt: platformWatchRuns.startedAt })
    .from(platformWatchRuns)
    .where(
      and(eq(platformWatchRuns.storesChecked, true), eq(platformWatchRuns.status, 'completed'))
    )
    .orderBy(desc(platformWatchRuns.startedAt))
    .limit(1)
  return rows[0]?.startedAt ?? null
}

export async function listWatchRuns(db: AppDatabase, limit: number, trigger?: WatchTrigger) {
  return db
    .select({
      id: platformWatchRuns.id,
      trigger: platformWatchRuns.trigger,
      status: platformWatchRuns.status,
      startedAt: platformWatchRuns.startedAt,
      completedAt: platformWatchRuns.completedAt,
      storesChecked: platformWatchRuns.storesChecked,
      openedCount: platformWatchRuns.openedCount,
      resolvedCount: platformWatchRuns.resolvedCount,
      activeCount: platformWatchRuns.activeCount,
      emailsSentCount: platformWatchRuns.emailsSentCount,
      aiStatus: platformWatchRuns.aiStatus,
      modelId: platformWatchRuns.modelId,
      errorCode: platformWatchRuns.errorCode
    })
    .from(platformWatchRuns)
    .where(trigger ? eq(platformWatchRuns.trigger, trigger) : undefined)
    .orderBy(desc(platformWatchRuns.startedAt))
    .limit(limit)
}

export async function findLatestWatchSummary(db: AppDatabase) {
  const rows = await db
    .select({
      summary: platformWatchRuns.summary,
      summarySource: platformWatchRuns.summarySource,
      startedAt: platformWatchRuns.startedAt
    })
    .from(platformWatchRuns)
    .where(isNotNull(platformWatchRuns.summary))
    .orderBy(desc(platformWatchRuns.startedAt))
    .limit(1)
  return rows[0] ?? null
}

export async function listAlertRecipients(db: AppDatabase, now: Date): Promise<AdminRecipient[]> {
  return db
    .select({ userId: user.id, name: user.name, email: user.email })
    .from(user)
    .where(
      and(
        eq(user.role, 'super_admin'),
        isNull(user.deletedAt),
        or(eq(user.banned, false), lt(user.banExpires, now)),
        sql`${user.email} NOT LIKE '%.local'`
      )
    )
    .limit(MAX_ADMIN_RECIPIENTS)
}

export async function loadAlertCandidates(
  db: AppDatabase,
  userId: string
): Promise<{ candidates: AlertCandidate[]; lastEmailedAt: Date | null }> {
  const [candidates, lastRows] = await db.batch([
    db
      .select({
        incidentId: platformIncidents.id,
        severity: platformIncidents.severity,
        openedAt: platformIncidents.openedAt,
        seenAt: platformIncidentReceipts.seenAt,
        emailAttemptedAt: platformIncidentReceipts.emailAttemptedAt,
        emailedAt: platformIncidentReceipts.emailedAt,
        emailCount: sql<number>`coalesce(${platformIncidentReceipts.emailCount}, 0)`
      })
      .from(platformIncidents)
      .leftJoin(
        platformIncidentReceipts,
        and(
          eq(platformIncidentReceipts.incidentId, platformIncidents.id),
          eq(platformIncidentReceipts.userId, userId)
        )
      )
      .where(
        and(
          eq(platformIncidents.status, 'open'),
          ne(platformIncidents.severity, 'info'),
          isNull(platformIncidentReceipts.seenAt)
        )
      )
      .limit(100),
    db
      .select({ lastEmailedAt: max(platformIncidentReceipts.emailedAt) })
      .from(platformIncidentReceipts)
      .where(eq(platformIncidentReceipts.userId, userId))
  ])
  return { candidates, lastEmailedAt: lastRows[0]?.lastEmailedAt ?? null }
}

export async function recordAlertEmail(
  db: AppDatabase,
  params: { userId: string; incidentIds: readonly string[]; delivered: boolean; now: Date }
): Promise<void> {
  const deliveredValues = params.delivered
    ? {
        emailedAt: params.now,
        emailCount: sql`${platformIncidentReceipts.emailCount} + 1`
      }
    : {}
  const statements: BatchItem<'sqlite'>[] = params.incidentIds.map((incidentId) =>
    db
      .insert(platformIncidentReceipts)
      .values({
        incidentId,
        userId: params.userId,
        emailAttemptedAt: params.now,
        emailedAt: params.delivered ? params.now : null,
        emailCount: params.delivered ? 1 : 0
      })
      .onConflictDoUpdate({
        target: [platformIncidentReceipts.incidentId, platformIncidentReceipts.userId],
        set: { emailAttemptedAt: params.now, ...deliveredValues }
      })
  )
  const [first, ...rest] = statements
  if (first) await db.batch([first, ...rest])
}
