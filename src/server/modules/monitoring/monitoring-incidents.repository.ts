import 'server-only'
import { and, desc, eq, inArray, isNull, lt, ne, or, sql, type SQL } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  platformIncidentReceipts,
  platformIncidents,
  user,
  workspaces
} from '@/server/db/schema'
import type { ListIncidentsQuery } from '@/shared/monitoring-schemas'
import type { IncidentWithReceipt } from './monitoring.types'

export const incidentColumns = {
  id: platformIncidents.id,
  dedupKey: platformIncidents.dedupKey,
  kind: platformIncidents.kind,
  scope: platformIncidents.scope,
  severity: platformIncidents.severity,
  status: platformIncidents.status,
  workspaceId: platformIncidents.workspaceId,
  workspaceName: workspaces.name,
  title: platformIncidents.title,
  summary: platformIncidents.summary,
  cause: platformIncidents.cause,
  action: platformIncidents.action,
  metricsJson: platformIncidents.metricsJson,
  analysisSource: platformIncidents.analysisSource,
  analysisAttempts: platformIncidents.analysisAttempts,
  detectionCount: platformIncidents.detectionCount,
  openedAt: platformIncidents.openedAt,
  lastDetectedAt: platformIncidents.lastDetectedAt,
  acknowledgedAt: platformIncidents.acknowledgedAt,
  acknowledgedByName: user.name,
  acknowledgedNote: platformIncidents.acknowledgedNote,
  resolvedAt: platformIncidents.resolvedAt
}

export const severityRank = sql<number>`case ${platformIncidents.severity} when 'critical' then 2 when 'warning' then 1 else 0 end`

function buildViewFilter(query: ListIncidentsQuery): SQL | undefined {
  const status =
    query.view === 'active'
      ? ne(platformIncidents.status, 'resolved')
      : eq(platformIncidents.status, query.view)
  return and(
    status,
    query.scope ? eq(platformIncidents.scope, query.scope) : undefined,
    query.severity ? eq(platformIncidents.severity, query.severity) : undefined,
    query.workspaceId ? eq(platformIncidents.workspaceId, query.workspaceId) : undefined
  )
}

type IncidentCursor = { timestamp: Date; id: string }

function buildCursorFilter(cursor: IncidentCursor, urgentFirst: boolean): SQL | undefined {
  const older = or(
    lt(platformIncidents.openedAt, cursor.timestamp),
    and(eq(platformIncidents.openedAt, cursor.timestamp), lt(platformIncidents.id, cursor.id))
  )
  if (!urgentFirst) return older
  const cursorRank = sql`(select ${severityRank} from ${platformIncidents} where ${platformIncidents.id} = ${cursor.id})`
  return or(lt(severityRank, cursorRank), and(eq(severityRank, cursorRank), older))
}

export async function listIncidentsForUser(
  db: AppDatabase,
  userId: string,
  query: ListIncidentsQuery,
  limit: number,
  cursor: IncidentCursor | null
): Promise<IncidentWithReceipt[]> {
  const urgentFirst = query.view !== 'resolved'
  return db
    .select({
      ...incidentColumns,
      seenAt: platformIncidentReceipts.seenAt,
      emailedAt: platformIncidentReceipts.emailedAt
    })
    .from(platformIncidents)
    .leftJoin(workspaces, eq(platformIncidents.workspaceId, workspaces.id))
    .leftJoin(user, eq(platformIncidents.acknowledgedBy, user.id))
    .leftJoin(
      platformIncidentReceipts,
      and(
        eq(platformIncidentReceipts.incidentId, platformIncidents.id),
        eq(platformIncidentReceipts.userId, userId)
      )
    )
    .where(and(buildViewFilter(query), cursor ? buildCursorFilter(cursor, urgentFirst) : undefined))
    .orderBy(
      ...(urgentFirst ? [desc(severityRank)] : []),
      desc(platformIncidents.openedAt),
      desc(platformIncidents.id)
    )
    .limit(limit + 1)
}

export async function findIncidentStatus(db: AppDatabase, incidentId: string) {
  const rows = await db
    .select({
      id: platformIncidents.id,
      status: platformIncidents.status
    })
    .from(platformIncidents)
    .where(eq(platformIncidents.id, incidentId))
    .limit(1)
  return rows[0] ?? null
}

export async function acknowledgeIncidentBatch(
  db: AppDatabase,
  params: {
    incidentId: string
    note: string | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(platformIncidents)
      .set({
        status: 'acknowledged',
        acknowledgedAt: params.now,
        acknowledgedBy: params.actorId,
        acknowledgedNote: params.note,
        updatedAt: params.now
      })
      .where(
        and(eq(platformIncidents.id, params.incidentId), eq(platformIncidents.status, 'open'))
      ),
    db.insert(auditLogs).values({
      workspaceId: null,
      requestId: params.requestId ?? null,
      eventCategory: 'platform',
      action: 'platform.incident_acknowledged',
      entityType: 'platform_incident',
      entityId: params.incidentId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function markIncidentsSeenRows(
  db: AppDatabase,
  userId: string,
  incidentIds: readonly string[],
  now: Date
): Promise<void> {
  const existing = await db
    .select({ id: platformIncidents.id })
    .from(platformIncidents)
    .where(inArray(platformIncidents.id, [...incidentIds]))
  const [first, ...rest] = existing.map(({ id }) =>
    db
      .insert(platformIncidentReceipts)
      .values({ incidentId: id, userId, seenAt: now })
      .onConflictDoUpdate({
        target: [platformIncidentReceipts.incidentId, platformIncidentReceipts.userId],
        set: { seenAt: now },
        setWhere: isNull(platformIncidentReceipts.seenAt)
      })
  )
  if (first) await db.batch([first, ...rest])
}

export async function loadUnseenAlerts(db: AppDatabase, userId: string) {
  return db
    .select({ id: platformIncidents.id, openedAt: platformIncidents.openedAt })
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
    .orderBy(desc(platformIncidents.openedAt))
    .limit(100)
}
