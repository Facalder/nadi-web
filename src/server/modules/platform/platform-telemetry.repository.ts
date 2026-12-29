import 'server-only'
import { and, eq, isNotNull, lt, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  platformIncidents,
  platformWatchRuns,
  systemCronRuns,
  systemErrorEvents
} from '@/server/db/schema'
import type { RecordCronRunInput, RecordSystemErrorInput } from './platform.types'

const ERROR_DEDUP_BUCKET_MS = 5 * 60_000
const MAX_BUCKET_OCCURRENCES = 100_000

export async function insertCronRun(db: AppDatabase, input: RecordCronRunInput): Promise<void> {
  await db.insert(systemCronRuns).values({
    id: crypto.randomUUID(),
    cronExpression: input.cronExpression.slice(0, 40),
    status: input.status,
    durationMs: Math.max(0, Math.round(input.durationMs)),
    expiredProposalsCount: input.expiredProposalsCount ?? 0,
    workspacesDueCount: input.workspacesDueCount ?? 0,
    workspacesScannedCount: input.workspacesScannedCount ?? 0,
    workspacesSkippedCount: input.workspacesSkippedCount ?? 0,
    workspacesFailedCount: input.workspacesFailedCount ?? 0,
    trashPurgedCount: input.trashPurgedCount ?? 0,
    errorCode: input.errorCode ? input.errorCode.slice(0, 64) : null,
    startedAt: input.startedAt,
    completedAt: input.completedAt
  })
}

export async function insertSystemErrorEvent(
  db: AppDatabase,
  input: RecordSystemErrorInput
): Promise<void> {
  const occurredAt = input.occurredAt ?? new Date()
  const code = input.code.slice(0, 64)
  const statusCode = input.statusCode ?? 500
  const routePattern = input.routePattern.slice(0, 120)
  const countDelta = Math.max(1, Math.min(20, input.occurrenceCount ?? 1))
  const bucketSlot = Math.floor(occurredAt.getTime() / ERROR_DEDUP_BUCKET_MS)
  const bucketKey = `${input.source}:${code}:${statusCode}:${routePattern}:${bucketSlot}`

  await db
    .insert(systemErrorEvents)
    .values({
      id: crypto.randomUUID(),
      source: input.source,
      code,
      statusCode,
      routePattern,
      method: input.method ? input.method.slice(0, 12) : null,
      requestId: input.requestId ? input.requestId.slice(0, 80) : null,
      bucketKey,
      occurrenceCount: countDelta,
      occurredAt
    })
    .onConflictDoUpdate({
      target: systemErrorEvents.bucketKey,
      targetWhere: isNotNull(systemErrorEvents.bucketKey),
      set: {
        occurrenceCount: sql`min(${MAX_BUCKET_OCCURRENCES}, ${systemErrorEvents.occurrenceCount} + ${countDelta})`,
        occurredAt,
        requestId: input.requestId
          ? input.requestId.slice(0, 80)
          : sql`${systemErrorEvents.requestId}`
      }
    })
}

export async function purgeOldTelemetryRows(db: AppDatabase, olderThan: Date): Promise<void> {
  await db.batch([
    db.delete(systemErrorEvents).where(lt(systemErrorEvents.occurredAt, olderThan)),
    db.delete(systemCronRuns).where(lt(systemCronRuns.startedAt, olderThan)),
    db.delete(platformWatchRuns).where(lt(platformWatchRuns.startedAt, olderThan)),
    db
      .delete(platformIncidents)
      .where(
        and(eq(platformIncidents.status, 'resolved'), lt(platformIncidents.resolvedAt, olderThan))
      )
  ])
}
