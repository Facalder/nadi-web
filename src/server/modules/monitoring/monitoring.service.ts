import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  decodeTimestampCursor,
  formatBusinessDate,
  requireDb
} from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { ALERT_TIMING } from '@/shared/monitoring-labels'
import type {
  AcknowledgeIncidentInput,
  AdminAlertPulseDto,
  IncidentDto,
  ListIncidentsQuery,
  MonitoringOverviewDto,
  MonitoringTrendsDto,
  PlatformTrendDay,
  TrendDays,
  WatchSummaryDto
} from '@/shared/monitoring-schemas'
import {
  acknowledgeIncidentBatch,
  findIncidentStatus,
  listIncidentsForUser,
  loadUnseenAlerts,
  markIncidentsSeenRows
} from './monitoring-incidents.repository'
import { compareIncidentPriority } from './monitoring-detectors'
import {
  loadOverviewNumbers,
  loadStoreJourney,
  loadTrendRows
} from './monitoring-insights.repository'
import { loadOwnerInteractionInsights } from './monitoring-interactions.repository'
import { findLatestWatchSummary, listWatchRuns } from './monitoring-watch.repository'
import { buildRuleSummary } from './monitoring-watch.service'
import type { IncidentWithReceipt } from './monitoring.types'

const MINUTE_MS = 60_000
const OVERVIEW_INCIDENT_POOL = 200
const OVERVIEW_INCIDENT_LIMIT = 5
const TRENDS_TTL_SECONDS = 600
const DEFAULT_INCIDENT_LIMIT = 20

function toIncidentDto(row: IncidentWithReceipt): IncidentDto {
  return {
    id: row.id,
    kind: row.kind,
    scope: row.scope,
    severity: row.severity,
    status: row.status,
    title: row.title,
    summary: row.summary,
    cause: row.cause,
    action: row.action,
    analysisSource: row.analysisSource,
    workspaceId: row.workspaceId,
    workspaceName: row.workspaceName,
    detectionCount: row.detectionCount,
    openedAt: row.openedAt.toISOString(),
    lastDetectedAt: row.lastDetectedAt.toISOString(),
    acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
    acknowledgedByName: row.acknowledgedByName,
    acknowledgedNote: row.acknowledgedNote,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    seen: row.seenAt !== null,
    emailedAt: row.emailedAt?.toISOString() ?? null
  }
}

export async function listIncidents(
  actor: AuthActor,
  query: ListIncidentsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<IncidentDto>> {
  const limit = query.limit ?? DEFAULT_INCIDENT_LIMIT
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listIncidentsForUser(requireDb(bindings), actor.userId, query, limit, cursor)
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.openedAt, id: row.id }))
  return { ...page, items: page.items.map(toIncidentDto) }
}

export async function acknowledgeIncident(
  actor: AuthActor,
  incidentId: string,
  input: AcknowledgeIncidentInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ id: string; status: 'acknowledged' | 'resolved' }> {
  const db = requireDb(bindings)
  const incident = await findIncidentStatus(db, incidentId)
  if (!incident) {
    throw new NotFoundError('Masalah tidak ditemukan', 'INCIDENT_NOT_FOUND')
  }
  if (incident.status !== 'open') {
    return { id: incident.id, status: incident.status }
  }
  const now = new Date()
  await acknowledgeIncidentBatch(db, {
    incidentId,
    note: input.note?.trim() || null,
    actorId: actor.userId,
    actorRole: actor.role,
    requestId,
    now
  })
  await markIncidentsSeenRows(db, actor.userId, [incidentId], now)
  return { id: incident.id, status: 'acknowledged' }
}

export async function markIncidentsSeen(
  actor: AuthActor,
  incidentIds: readonly string[],
  bindings: RuntimeBindings
): Promise<AdminAlertPulseDto> {
  await markIncidentsSeenRows(
    requireDb(bindings),
    actor.userId,
    [...new Set(incidentIds)],
    new Date()
  )
  return getAdminAlertPulse(actor, bindings)
}

export async function getAdminAlertPulse(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<AdminAlertPulseDto> {
  const rows = await loadUnseenAlerts(requireDb(bindings), actor.userId)
  const [latest] = rows
  return {
    unseenCount: rows.length,
    marker: latest ? `${latest.id}:${latest.openedAt.getTime()}` : null
  }
}

export async function getMonitoringOverview(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<MonitoringOverviewDto> {
  const db = requireDb(bindings)
  const now = new Date()
  const [rows, today, latestSummary, runs] = await Promise.all([
    listIncidentsForUser(db, actor.userId, { view: 'active' }, OVERVIEW_INCIDENT_POOL, null),
    loadOverviewNumbers(db, now, formatBusinessDate(now)),
    findLatestWatchSummary(db),
    listWatchRuns(db, 1, 'cron')
  ])
  const open = rows.filter((row) => row.status === 'open').sort(compareIncidentPriority)
  const lastRun = runs[0] ?? null
  const lastRunMs = lastRun?.startedAt.getTime() ?? 0
  const countOf = (severity: IncidentDto['severity']) =>
    open.filter((row) => row.severity === severity).length

  const ruleSummary: WatchSummaryDto = {
    text: buildRuleSummary([...open, ...rows.filter((row) => row.status === 'acknowledged')]),
    source: 'rule',
    generatedAt: (lastRun?.startedAt ?? now).toISOString()
  }
  const usesSaved =
    open.length > 0 && latestSummary?.summary && latestSummary.summarySource === 'ai'
  return {
    attention: {
      critical: countOf('critical'),
      warning: countOf('warning'),
      info: countOf('info'),
      acknowledged: rows.length - open.length,
      unseen: open.filter((row) => row.seenAt === null && row.severity !== 'info').length
    },
    incidents: open.slice(0, OVERVIEW_INCIDENT_LIMIT).map(toIncidentDto),
    summary:
      usesSaved && latestSummary.summary
        ? {
            text: latestSummary.summary,
            source: 'ai',
            generatedAt: latestSummary.startedAt.toISOString()
          }
        : ruleSummary,
    watch: {
      lastRunAt: lastRun?.startedAt.toISOString() ?? null,
      isLate: now.getTime() - lastRunMs > ALERT_TIMING.watchLateMinutes * MINUTE_MS
    },
    today
  }
}

function buildTrendSeries(
  rows: Awaited<ReturnType<typeof loadTrendRows>>,
  fromDate: string,
  days: number
): PlatformTrendDay[] {
  const series = Array.from({ length: days }, (_, index) => ({
    date: addDaysToDateKey(fromDate, index),
    storesSelling: 0,
    newStores: 0,
    aiCompleted: 0,
    aiFailed: 0,
    tokens: 0,
    errors: 0
  }))
  const byDate = new Map(series.map((day) => [day.date, day]))
  for (const row of rows.selling) {
    const day = byDate.get(row.date)
    if (day) day.storesSelling = row.value
  }
  for (const row of rows.newStores) {
    const day = byDate.get(row.date)
    if (day) day.newStores = row.value
  }
  for (const row of rows.runs) {
    const day = byDate.get(row.date)
    if (!day) continue
    day.aiCompleted = row.completed
    day.aiFailed = row.failed
    day.tokens += row.tokens
  }
  for (const row of rows.chatTokens) {
    const day = byDate.get(row.date)
    if (day) day.tokens += row.value
  }
  for (const row of rows.errors) {
    const day = byDate.get(row.date)
    if (day) day.errors = row.value
  }
  return series
}

export async function getMonitoringTrends(
  days: TrendDays,
  bindings: RuntimeBindings
): Promise<MonitoringTrendsDto> {
  const now = new Date()
  const today = formatBusinessDate(now)
  const store = getCacheStore(bindings.CACHE_KV, bindings)
  const cacheKey = `admin:trends:${today}:${days}`
  try {
    const cached = await store.get<MonitoringTrendsDto>(cacheKey)
    if (cached) return cached
  } catch (error) {
    getLogger().warn({ err: error }, 'Cache get tren platform gagal')
  }

  const db = requireDb(bindings)
  const fromDate = addDaysToDateKey(today, 1 - days)
  const [rows, journey, interactions] = await Promise.all([
    loadTrendRows(db, fromDate),
    loadStoreJourney(db, today),
    loadOwnerInteractionInsights(db, fromDate)
  ])
  const dto: MonitoringTrendsDto = {
    days,
    series: buildTrendSeries(rows, fromDate, days),
    journey,
    ...interactions,
    generatedAt: now.toISOString()
  }
  try {
    await store.set(cacheKey, dto, TRENDS_TTL_SECONDS)
  } catch (error) {
    getLogger().warn({ err: error }, 'Cache set tren platform gagal')
  }
  return dto
}
