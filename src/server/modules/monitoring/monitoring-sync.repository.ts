import 'server-only'
import { and, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import { platformIncidentReceipts, platformIncidents, user, workspaces } from '@/server/db/schema'
import { incidentColumns, severityRank } from './monitoring-incidents.repository'
import type { IncidentSyncPlan } from './monitoring-sync'
import type { IncidentAnalysis, IncidentDraft, IncidentRow } from './monitoring.types'

const ID_CHUNK = 80
const MAX_ACTIVE_INCIDENTS = 500

function chunkIds(ids: readonly string[]): string[][] {
  const chunks: string[][] = []
  for (let index = 0; index < ids.length; index += ID_CHUNK) {
    chunks.push(ids.slice(index, index + ID_CHUNK))
  }
  return chunks
}

export async function listActiveIncidents(db: AppDatabase): Promise<IncidentRow[]> {
  return db
    .select(incidentColumns)
    .from(platformIncidents)
    .leftJoin(workspaces, eq(platformIncidents.workspaceId, workspaces.id))
    .leftJoin(user, eq(platformIncidents.acknowledgedBy, user.id))
    .where(ne(platformIncidents.status, 'resolved'))
    .orderBy(desc(severityRank), desc(platformIncidents.openedAt))
    .limit(MAX_ACTIVE_INCIDENTS)
}

export async function listResolvedSince(db: AppDatabase, since: Date): Promise<IncidentRow[]> {
  return db
    .select(incidentColumns)
    .from(platformIncidents)
    .leftJoin(workspaces, eq(platformIncidents.workspaceId, workspaces.id))
    .leftJoin(user, eq(platformIncidents.acknowledgedBy, user.id))
    .where(and(eq(platformIncidents.status, 'resolved'), gte(platformIncidents.resolvedAt, since)))
    .orderBy(desc(platformIncidents.resolvedAt))
    .limit(MAX_ACTIVE_INCIDENTS)
}

function draftContent(draft: IncidentDraft) {
  return {
    severity: draft.severity,
    title: draft.title.slice(0, 160),
    summary: draft.summary.slice(0, 400),
    metricsJson: JSON.stringify(draft.metrics)
  }
}

function freshState(draft: IncidentDraft, now: Date) {
  return {
    ...draftContent(draft),
    cause: draft.cause,
    action: draft.action,
    status: 'open' as const,
    analysisSource: 'rule' as const,
    analysisAttempts: 0,
    openedAt: now,
    lastDetectedAt: now,
    acknowledgedAt: null,
    acknowledgedBy: null,
    acknowledgedNote: null,
    resolvedAt: null,
    updatedAt: now
  }
}

export async function applyIncidentSync(
  db: AppDatabase,
  plan: IncidentSyncPlan,
  now: Date
): Promise<string[]> {
  const statements: BatchItem<'sqlite'>[] = []
  const insertedIds: string[] = []

  for (const draft of plan.inserts) {
    const id = crypto.randomUUID()
    insertedIds.push(id)
    statements.push(
      db
        .insert(platformIncidents)
        .values({
          id,
          dedupKey: draft.dedupKey,
          kind: draft.kind,
          scope: draft.scope,
          workspaceId: draft.workspaceId,
          createdAt: now,
          ...freshState(draft, now)
        })
        .onConflictDoNothing()
    )
  }

  const restarted = [
    ...plan.escalations.map((item) => ({ ...item, escalated: true })),
    ...plan.reopens
  ]
  for (const item of restarted) {
    statements.push(
      db
        .update(platformIncidents)
        .set({
          ...freshState(item.draft, now),
          detectionCount: sql`${platformIncidents.detectionCount} + 1`
        })
        .where(eq(platformIncidents.id, item.id)),
      db
        .update(platformIncidentReceipts)
        .set(
          item.escalated
            ? { seenAt: null, emailAttemptedAt: null, emailedAt: null, emailCount: 0 }
            : { seenAt: null }
        )
        .where(eq(platformIncidentReceipts.incidentId, item.id))
    )
  }

  for (const item of plan.refreshes) {
    statements.push(
      db
        .update(platformIncidents)
        .set({ ...draftContent(item.draft), updatedAt: now })
        .where(eq(platformIncidents.id, item.id))
    )
  }
  for (const ids of chunkIds(plan.stillActiveIds)) {
    statements.push(
      db
        .update(platformIncidents)
        .set({
          lastDetectedAt: now,
          detectionCount: sql`${platformIncidents.detectionCount} + 1`
        })
        .where(inArray(platformIncidents.id, ids))
    )
  }
  for (const ids of chunkIds(plan.resolvedIds)) {
    statements.push(
      db
        .update(platformIncidents)
        .set({ status: 'resolved', resolvedAt: now, updatedAt: now })
        .where(and(inArray(platformIncidents.id, ids), ne(platformIncidents.status, 'resolved')))
    )
  }

  const [first, ...rest] = statements
  if (first) await db.batch([first, ...rest])
  return [...insertedIds, ...restarted.map((item) => item.id)]
}

export async function saveIncidentAnalyses(
  db: AppDatabase,
  analyses: readonly IncidentAnalysis[],
  attemptedIds: readonly string[],
  now: Date
): Promise<void> {
  const statements: BatchItem<'sqlite'>[] = analyses.map((item) =>
    db
      .update(platformIncidents)
      .set({ cause: item.cause, action: item.action, analysisSource: 'ai', updatedAt: now })
      .where(eq(platformIncidents.id, item.incidentId))
  )
  for (const ids of chunkIds(attemptedIds)) {
    statements.push(
      db
        .update(platformIncidents)
        .set({ analysisAttempts: sql`${platformIncidents.analysisAttempts} + 1` })
        .where(inArray(platformIncidents.id, ids))
    )
  }
  const [first, ...rest] = statements
  if (first) await db.batch([first, ...rest])
}
