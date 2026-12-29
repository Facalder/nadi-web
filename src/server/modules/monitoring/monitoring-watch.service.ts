import 'server-only'
import { formatBusinessDate, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import { ALERT_TIMING } from '@/shared/monitoring-labels'
import { analyzeIncidents } from './monitoring-ai.service'
import { emailUnseenAlerts } from './monitoring-alerts.service'
import { detectIncidents } from './monitoring-detectors'
import {
  loadStoreSignals,
  loadSystemSignals,
  loadTokenSignals
} from './monitoring-signals.repository'
import { planIncidentSync } from './monitoring-sync'
import {
  applyIncidentSync,
  listActiveIncidents,
  listResolvedSince,
  saveIncidentAnalyses
} from './monitoring-sync.repository'
import { claimWatchRun, findLastStoreCheckAt, finishWatchRun } from './monitoring-watch.repository'
import type { IncidentRow, WatchOptions, WatchOutcome, WatchSignals } from './monitoring.types'

const MINUTE_MS = 60_000
const CRON_SLOT_MS = 5 * MINUTE_MS

export function buildRuleSummary(
  incidents: ReadonlyArray<Pick<IncidentRow, 'severity' | 'status' | 'title'>>
): string {
  const open = incidents.filter((incident) => incident.status === 'open')
  const [top] = open
  if (!top) {
    return incidents.length > 0
      ? `Semua masalah yang tersisa sudah kamu tangani. Kami terus memantau sampai kondisinya pulih.`
      : 'Tidak ada masalah terbuka. Toko dan layanan berjalan normal.'
  }
  const critical = open.filter((incident) => incident.severity === 'critical').length
  const detail = critical > 0 ? `, ${critical} di antaranya kritis` : ''
  return `${open.length} masalah masih terbuka${detail}. Dahulukan: ${top.title}.`
}

async function collectSignals(
  db: AppDatabase,
  bindings: RuntimeBindings,
  now: Date,
  checkStores: boolean
): Promise<WatchSignals> {
  const today = formatBusinessDate(now)
  const [controls, stores, system, tokens] = await Promise.all([
    getEffectivePlatformControls(bindings, now),
    checkStores ? loadStoreSignals(db, now, today) : null,
    loadSystemSignals(db, now),
    checkStores ? loadTokenSignals(db, now) : null
  ])
  return {
    now,
    today,
    maintenanceActive: controls.maintenanceMode !== 'normal',
    aiPaused: controls.aiGlobalPaused,
    stores,
    system,
    tokens
  }
}

async function executeWatch(
  db: AppDatabase,
  bindings: RuntimeBindings,
  runId: string,
  checkStores: boolean,
  options: WatchOptions & { now: Date }
): Promise<WatchOutcome> {
  const { now } = options
  const signals = await collectSignals(db, bindings, now, checkStores)
  const [active, recentlyResolved] = await Promise.all([
    listActiveIncidents(db),
    listResolvedSince(db, new Date(now.getTime() - ALERT_TIMING.reopenHours * 60 * MINUTE_MS))
  ])
  const plan = planIncidentSync({
    drafts: detectIncidents(signals),
    active,
    recentlyResolved,
    slowEvaluated: checkStores,
    now
  })
  const opened = await applyIncidentSync(db, plan, now)

  let current = await listActiveIncidents(db)
  const analysis = await analyzeIncidents({
    incidents: current,
    aiPaused: signals.aiPaused,
    bindings,
    deps: options.deps
  })
  if (analysis.attemptedIds.length > 0) {
    await saveIncidentAnalyses(db, analysis.analyses, analysis.attemptedIds, now)
    current = await listActiveIncidents(db)
  }

  const emailsSent =
    options.trigger === 'cron' ? await emailUnseenAlerts(db, current, bindings, now) : 0
  const changed = opened.length > 0 || plan.resolvedIds.length > 0
  const summary = analysis.summary ?? (changed ? buildRuleSummary(current) : null)
  await finishWatchRun(db, runId, {
    status: 'completed',
    openedCount: opened.length,
    resolvedCount: plan.resolvedIds.length,
    activeCount: current.length,
    emailsSentCount: emailsSent,
    aiStatus: analysis.aiStatus,
    modelId: analysis.modelId,
    inputTokens: analysis.inputTokens,
    outputTokens: analysis.outputTokens,
    summary,
    summarySource: summary ? (analysis.summary ? 'ai' : 'rule') : null,
    completedAt: new Date()
  })
  return {
    runId,
    opened: opened.length,
    resolved: plan.resolvedIds.length,
    active: current.length,
    emailsSent,
    aiStatus: analysis.aiStatus
  }
}

export async function runAdminWatch(
  bindings: RuntimeBindings,
  options: WatchOptions
): Promise<WatchOutcome> {
  const db = requireDb(bindings)
  const now = options.now ?? new Date()
  const lastStoreCheck = await findLastStoreCheckAt(db)
  const storeCheckAge = lastStoreCheck
    ? now.getTime() - lastStoreCheck.getTime()
    : Number.POSITIVE_INFINITY
  const checkStores =
    options.trigger === 'manual' ||
    storeCheckAge >= (ALERT_TIMING.storeCheckMinutes - 1) * MINUTE_MS
  const slotKey =
    options.trigger === 'cron'
      ? `cron:${Math.floor(now.getTime() / CRON_SLOT_MS)}`
      : `manual:${crypto.randomUUID()}`
  const runId = await claimWatchRun(db, {
    slotKey,
    trigger: options.trigger,
    storesChecked: checkStores,
    now
  })
  if (!runId) {
    return { runId: null, opened: 0, resolved: 0, active: 0, emailsSent: 0, aiStatus: 'not_needed' }
  }

  try {
    return await executeWatch(db, bindings, runId, checkStores, { ...options, now })
  } catch (error) {
    await finishWatchRun(db, runId, {
      status: 'failed',
      errorCode: error instanceof Error ? error.name.slice(0, 64) : 'WATCH_FAILED',
      completedAt: new Date()
    })
    throw error
  }
}

export async function runAdminWatchSafe(bindings: RuntimeBindings, now: Date): Promise<void> {
  if (!bindings.DB) return
  try {
    await runAdminWatch(bindings, { trigger: 'cron', now })
  } catch (error) {
    getLogger().error({ err: error }, 'Pengawasan otomatis platform gagal')
  }
}
