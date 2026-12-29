import 'server-only'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { checkSystemHealth } from '@/server/modules/health/health.service'
import type { DependencyProbeStatus } from '@/server/modules/health/health.types'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import { formatNumberId } from '@/shared/format'
import { WATCH_LIMITS } from '@/shared/monitoring-labels'
import type {
  AiModelUsageDto,
  MonitoringSystemDto,
  SystemServiceDto,
  WatchRunDto
} from '@/shared/monitoring-schemas'
import { loadSystemSignals } from './monitoring-signals.repository'
import { loadSystemRows } from './monitoring-system.repository'
import { listWatchRuns } from './monitoring-watch.repository'
import type { SystemSignals } from './monitoring.types'

const MINUTE_MS = 60_000
const HISTORY_LIMIT = 12
const ERROR_GROUP_LIMIT = 20

function describeProbe(
  key: 'database' | 'cache',
  status: DependencyProbeStatus,
  okDetail: string
): SystemServiceDto {
  const detail = {
    ok: okDetail,
    degraded: 'Tidak merespons saat dicek',
    unconfigured: 'Belum dihubungkan'
  }[status]
  return { key, status, detail }
}

function describeSchedule(system: SystemSignals, now: Date): SystemServiceDto {
  const [last] = system.cronRuns
  if (!last) {
    return { key: 'schedule', status: 'late', detail: 'Belum pernah berjalan' }
  }
  const minutes = Math.max(0, Math.floor((now.getTime() - last.startedAt.getTime()) / MINUTE_MS))
  if (minutes > WATCH_LIMITS.cronGapMinutes) {
    return {
      key: 'schedule',
      status: 'late',
      detail: `Terakhir berjalan ${formatNumberId(minutes)} menit lalu`
    }
  }
  if (last.status === 'failed') {
    return { key: 'schedule', status: 'degraded', detail: 'Pemeriksaan terakhir gagal' }
  }
  return {
    key: 'schedule',
    status: 'ok',
    detail: minutes === 0 ? 'Baru saja berjalan' : `Berjalan ${minutes} menit lalu`
  }
}

function describeEmail(system: SystemSignals, configured: boolean): SystemServiceDto {
  if (!configured) {
    return { key: 'email', status: 'unconfigured', detail: 'Kunci Resend belum diisi' }
  }
  const failures = system.errors
    .filter((row) => row.source === 'email_resend')
    .reduce((sum, row) => sum + row.hourCount, 0)
  return failures > 0
    ? {
        key: 'email',
        status: failures >= WATCH_LIMITS.emailFailures ? 'degraded' : 'ok',
        detail: `${formatNumberId(failures)} gagal terkirim dalam 1 jam`
      }
    : { key: 'email', status: 'ok', detail: 'Tidak ada kegagalan dalam 1 jam' }
}

function describeAssistant(
  system: SystemSignals,
  configured: boolean,
  paused: boolean
): SystemServiceDto {
  if (!configured) {
    return { key: 'assistant', status: 'unconfigured', detail: 'Kunci OpenRouter belum diisi' }
  }
  if (paused) {
    return { key: 'assistant', status: 'paused', detail: 'Dijeda dari Kontrol Platform' }
  }
  const finished = system.aiRuns.completed + system.aiRuns.failed
  if (finished === 0) {
    return { key: 'assistant', status: 'ok', detail: 'Tidak ada pemeriksaan dalam 1 jam' }
  }
  const failedPercent = (system.aiRuns.failed / finished) * 100
  return {
    key: 'assistant',
    status: failedPercent >= WATCH_LIMITS.aiFailureWarningPercent ? 'degraded' : 'ok',
    detail: `${formatNumberId(system.aiRuns.completed)} dari ${formatNumberId(finished)} pemeriksaan berhasil dalam 1 jam`
  }
}

function mergeModelUsage(
  rows: Array<{
    modelId: string | null
    requests: number
    inputTokens: number
    outputTokens: number
  }>
): AiModelUsageDto[] {
  const byModel = new Map<string, AiModelUsageDto>()
  for (const row of rows) {
    if (!row.modelId) continue
    const current = byModel.get(row.modelId)
    byModel.set(row.modelId, {
      modelId: row.modelId,
      requests: (current?.requests ?? 0) + row.requests,
      inputTokens: (current?.inputTokens ?? 0) + row.inputTokens,
      outputTokens: (current?.outputTokens ?? 0) + row.outputTokens
    })
  }
  return [...byModel.values()].sort(
    (a, b) => b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens)
  )
}

function toWatchRunDto(row: Awaited<ReturnType<typeof listWatchRuns>>[number]): WatchRunDto {
  const { completedAt, startedAt, ...rest } = row
  return {
    ...rest,
    startedAt: startedAt.toISOString(),
    durationMs: completedAt ? Math.max(0, completedAt.getTime() - startedAt.getTime()) : 0
  }
}

export async function getMonitoringSystem(bindings: RuntimeBindings): Promise<MonitoringSystemDto> {
  const db = requireDb(bindings)
  const env = getServerEnv(bindings)
  const now = new Date()
  const [health, controls, system, rows, watchRuns] = await Promise.all([
    checkSystemHealth({ bindings }),
    getEffectivePlatformControls(bindings, now),
    loadSystemSignals(db, now),
    loadSystemRows(db, now, HISTORY_LIMIT),
    listWatchRuns(db, HISTORY_LIMIT)
  ])
  return {
    services: [
      describeProbe('database', health.checks.d1, 'Merespons normal'),
      describeProbe('cache', health.checks.cache.status, 'Merespons normal'),
      describeSchedule(system, now),
      describeEmail(system, env.RESEND_API_KEY.trim().length > 0),
      describeAssistant(system, env.OPENROUTER_API_KEY.trim().length > 0, controls.aiGlobalPaused)
    ],
    cronRuns: rows.cronRuns.map((row) => ({ ...row, startedAt: row.startedAt.toISOString() })),
    watchRuns: watchRuns.map(toWatchRunDto),
    errorGroups: rows.errorGroups.slice(0, ERROR_GROUP_LIMIT).map((row) => ({
      ...row,
      lastOccurredAt: (row.lastOccurredAt ?? now).toISOString()
    })),
    aiModels: mergeModelUsage(rows.usage),
    generatedAt: now.toISOString()
  }
}
