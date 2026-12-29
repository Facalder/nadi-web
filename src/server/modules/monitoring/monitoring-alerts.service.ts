import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { buildPlatformAlertEmail, resolveEmailBrandUrls } from '@/server/mail/ops-templates'
import { sendEmailWithResend } from '@/server/mail/resend'
import { ALERT_TIMING } from '@/shared/monitoring-labels'
import { ROUTES } from '@/shared/routes'
import {
  listAlertRecipients,
  loadAlertCandidates,
  recordAlertEmail
} from './monitoring-watch.repository'
import type { AdminRecipient, AlertCandidate, IncidentRow } from './monitoring.types'

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const MAX_INCIDENTS_PER_EMAIL = 10

function elapsedSince(date: Date | null, now: Date): number {
  return date ? now.getTime() - date.getTime() : Number.POSITIVE_INFINITY
}

function isReadyToEmail(candidate: AlertCandidate, now: Date): boolean {
  if (candidate.severity === 'info' || candidate.seenAt) return false
  const graceMinutes =
    candidate.severity === 'critical'
      ? ALERT_TIMING.criticalGraceMinutes
      : ALERT_TIMING.warningGraceMinutes
  if (elapsedSince(candidate.openedAt, now) < graceMinutes * MINUTE_MS) return false
  if (candidate.emailCount >= ALERT_TIMING.maxEmailsPerIncident) return false
  if (elapsedSince(candidate.emailedAt, now) < ALERT_TIMING.reminderHours * HOUR_MS) return false
  return elapsedSince(candidate.emailAttemptedAt, now) >= ALERT_TIMING.emailGapMinutes * MINUTE_MS
}

export function selectAlertsToEmail(
  candidates: readonly AlertCandidate[],
  lastEmailedAt: Date | null,
  now: Date
): AlertCandidate[] {
  const ready = candidates.filter((candidate) => isReadyToEmail(candidate, now))
  const recentlyEmailed =
    elapsedSince(lastEmailedAt, now) < ALERT_TIMING.emailGapMinutes * MINUTE_MS
  const hasCritical = ready.some((candidate) => candidate.severity === 'critical')
  return recentlyEmailed && !hasCritical ? [] : ready
}

async function emailRecipient(
  db: AppDatabase,
  recipient: AdminRecipient,
  incidentsById: ReadonlyMap<string, IncidentRow>,
  bindings: RuntimeBindings,
  now: Date
): Promise<boolean> {
  const { candidates, lastEmailedAt } = await loadAlertCandidates(db, recipient.userId)
  const selectedIds = new Set(
    selectAlertsToEmail(candidates, lastEmailedAt, now).map((item) => item.incidentId)
  )
  const incidents = [...incidentsById.values()].filter((incident) => selectedIds.has(incident.id))
  if (incidents.length === 0) return false

  const appUrl = getServerEnv(bindings).BETTER_AUTH_URL
  const origin = resolveEmailBrandUrls(appUrl).appUrl ?? 'http://localhost:3000'
  const visible = incidents.slice(0, MAX_INCIDENTS_PER_EMAIL)
  let delivered = false
  try {
    const message = await buildPlatformAlertEmail({
      to: recipient.email,
      name: recipient.name,
      incidents: visible.map((incident) => ({
        title: incident.title,
        summary: incident.summary,
        action: incident.action,
        severity: incident.severity,
        openedAt: incident.openedAt.toISOString()
      })),
      hiddenCount: incidents.length - visible.length,
      monitoringUrl: new URL(ROUTES.ADMIN_MONITORING, origin).toString(),
      appUrl
    })
    await sendEmailWithResend(message, bindings)
    delivered = true
  } catch (error) {
    getLogger().warn({ err: error, userId: recipient.userId }, 'Email peringatan admin tertunda')
  }
  await recordAlertEmail(db, {
    userId: recipient.userId,
    incidentIds: incidents.map((incident) => incident.id),
    delivered,
    now
  })
  return delivered
}

export async function emailUnseenAlerts(
  db: AppDatabase,
  incidents: readonly IncidentRow[],
  bindings: RuntimeBindings,
  now: Date
): Promise<number> {
  const urgent = incidents.filter(
    (incident) => incident.status === 'open' && incident.severity !== 'info'
  )
  if (urgent.length === 0) return 0
  const incidentsById = new Map(urgent.map((incident) => [incident.id, incident]))
  let sent = 0
  for (const recipient of await listAlertRecipients(db, now)) {
    if (await emailRecipient(db, recipient, incidentsById, bindings, now)) sent += 1
  }
  return sent
}
