import { chartBarClassAt, chartColorAt } from '@/components/layout/chart-series'
import type { PieDatum } from '@/components/layout/chart-pie'
import type { TableStatusTone } from '@/components/layout/owner-table-cells'
import { formatNumberId } from '@/shared/format'
import {
  ERROR_SOURCE_LABELS,
  FEATURE_ADOPTION_LABELS,
  formatDuration
} from '@/shared/monitoring-format'
import type { SystemErrorSource } from '@/shared/platform-schemas'
import type { MonitoringOverviewDto, MonitoringSystemDto, MonitoringTrendsDto } from '../types'

export type UsageTab = 'features' | 'tokens' | 'errors'

export type PieDataset = {
  items: PieDatum[]
  totalLabel: string
  totalValue: string
  ariaLabel: string
  emptyTitle: string
  emptyDescription: string
}

export type HealthSummary = {
  tone: TableStatusTone
  label: string
  healthy: number
  total: number
  degraded: number
}

export type PerformanceMetric = {
  label: string
  value: string
  detail: string
  danger: boolean
}

export const TAB_FOOTER_NOTES: Record<UsageTab, string> = {
  features: 'Pemakaian fitur 30 hari · Klik Pemantauan untuk detail lengkap',
  tokens: 'Pemakaian token AI 7 hari · Klik Pemantauan untuk detail lengkap',
  errors: 'Sebaran kegagalan 24 jam · Klik Pemantauan untuk detail lengkap'
}

function capSlices(
  rows: ReadonlyArray<{ id: string; label: string; value: number }>,
  unit: string
): PieDatum[] {
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  const limited =
    sorted.length > 5
      ? [
          ...sorted.slice(0, 4),
          {
            id: 'other',
            label: 'Lainnya',
            value: sorted.slice(4).reduce((sum, row) => sum + row.value, 0)
          }
        ]
      : sorted
  return limited.map((row, index) => ({
    id: row.id,
    label: row.label,
    value: row.value,
    valueText: `${formatNumberId(row.value)} ${unit}`,
    color: chartColorAt(index),
    barClassName: chartBarClassAt(index)
  }))
}

export function buildUsageDataset(
  tab: UsageTab,
  trends: MonitoringTrendsDto | undefined,
  system: MonitoringSystemDto | undefined
): PieDataset | null {
  if (tab === 'features') {
    if (!trends) return null
    const active = trends.featureAdoption.items
      .filter((item) => item.stores > 0)
      .map((item) => ({
        id: item.key,
        label: FEATURE_ADOPTION_LABELS[item.key],
        value: item.stores
      }))
    const total = active.reduce((sum, item) => sum + item.value, 0)
    return {
      items: capSlices(active, 'toko'),
      totalLabel: 'Total pakai',
      totalValue: formatNumberId(total),
      ariaLabel: 'Proporsi pemakaian fitur oleh toko aktif',
      emptyTitle: 'Belum ada pemakaian fitur',
      emptyDescription: 'Distribusi fitur tampil setelah toko aktif mulai memakai modul.'
    }
  }
  if (!system) return null
  if (tab === 'tokens') {
    const rows = system.aiModels
      .map((model) => ({
        id: model.modelId,
        label: model.modelId,
        value: model.inputTokens + model.outputTokens
      }))
      .filter((row) => row.value > 0)
    const total = rows.reduce((sum, row) => sum + row.value, 0)
    return {
      items: capSlices(rows, 'token'),
      totalLabel: 'Total token',
      totalValue: formatNumberId(total),
      ariaLabel: 'Proporsi pemakaian token AI dalam 7 hari',
      emptyTitle: 'Belum ada pemakaian token AI',
      emptyDescription: 'Distribusi token tampil setelah asisten dipakai dalam 7 hari terakhir.'
    }
  }
  const bySource = new Map<SystemErrorSource, number>()
  for (const group of system.errorGroups) {
    if (group.occurrences <= 0) continue
    bySource.set(group.source, (bySource.get(group.source) ?? 0) + group.occurrences)
  }
  const rows = [...bySource.entries()].map(([source, value]) => ({
    id: source,
    label: ERROR_SOURCE_LABELS[source],
    value
  }))
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  return {
    items: capSlices(rows, 'kejadian'),
    totalLabel: 'Total gagal',
    totalValue: formatNumberId(total),
    ariaLabel: 'Proporsi kegagalan sistem dalam 24 jam',
    emptyTitle: 'Tidak ada kegagalan 24 jam',
    emptyDescription: 'Seluruh permintaan server, halaman, dan email tercatat normal.'
  }
}

export function resolveHealthStatus(
  overview: MonitoringOverviewDto | undefined,
  system: MonitoringSystemDto | undefined
): HealthSummary {
  const services = system?.services ?? []
  const healthy = services.filter((service) => service.status === 'ok').length
  const degraded = services.filter(
    (service) => service.status === 'degraded' || service.status === 'late'
  ).length
  const critical = overview?.attention.critical ?? 0
  const warnings = overview?.attention.warning ?? 0
  if (degraded > 0 || critical > 0) {
    return { tone: 'danger', label: 'Terganggu', healthy, total: services.length, degraded }
  }
  if (services.length - healthy > 0 || warnings > 0 || overview?.watch.isLate) {
    return { tone: 'warn', label: 'Perlu perhatian', healthy, total: services.length, degraded }
  }
  return { tone: 'active', label: 'Normal', healthy, total: services.length, degraded }
}

export function resolveMonitoringPeek(
  health: HealthSummary,
  unavailable: boolean
): { tone: TableStatusTone; tag: string | null; ariaLabel: string } {
  if (unavailable) {
    return { tone: 'muted', tag: null, ariaLabel: 'Buka Pemantauan' }
  }
  const tag =
    health.degraded > 0
      ? 'Terganggu'
      : health.tone === 'warn'
        ? 'Perhatian'
        : health.total > 0
          ? `${health.healthy}/${health.total}`
          : health.label
  const ariaLabel =
    health.total > 0
      ? `Buka Pemantauan, status ${health.label} (${health.healthy}/${health.total} layanan)`
      : `Buka Pemantauan, status ${health.label}`
  return { tone: health.tone, tag, ariaLabel }
}

export function buildPerformanceMetrics(
  overview: MonitoringOverviewDto | undefined,
  system: MonitoringSystemDto | undefined,
  overviewPending: boolean,
  systemPending: boolean
): PerformanceMetric[] {
  const health = resolveHealthStatus(overview, system)
  const latestWatch = system?.watchRuns[0]
  const latestCron = system?.cronRuns[0]
  const durationMs = latestWatch?.durationMs ?? latestCron?.durationMs ?? null
  const errors24h = overview?.today.errors24h ?? 0
  const aiFailed24h = overview?.today.aiFailed24h ?? 0
  return [
    {
      label: 'Layanan',
      value: systemPending
        ? '…'
        : health.total > 0
          ? `${health.healthy}/${health.total}`
          : 'Belum ada',
      detail: systemPending
        ? 'Memuat status'
        : health.degraded > 0
          ? `${health.degraded} terganggu`
          : 'Status saat ini',
      danger: health.degraded > 0
    },
    {
      label: 'Toko berjualan',
      value: overviewPending
        ? '…'
        : overview
          ? formatNumberId(overview.today.storesSelling)
          : 'Belum ada',
      detail: overviewPending
        ? 'Memuat ringkasan'
        : overview
          ? `dari ${formatNumberId(overview.today.activeStores)} aktif`
          : 'Hari ini',
      danger: false
    },
    {
      label: 'Waktu cek',
      value: systemPending ? '…' : durationMs !== null ? formatDuration(durationMs) : 'Belum ada',
      detail: systemPending
        ? 'Memuat riwayat'
        : latestWatch
          ? 'Cek pemantauan'
          : latestCron
            ? 'Jadwal otomatis'
            : 'Belum ada data',
      danger: false
    },
    {
      label: 'Kegagalan 24 jam',
      value: overviewPending ? '…' : overview ? formatNumberId(errors24h) : 'Belum ada',
      detail: overviewPending
        ? 'Memuat ringkasan'
        : aiFailed24h > 0
          ? `${formatNumberId(aiFailed24h)} gagal AI`
          : 'AI normal',
      danger: errors24h > 0
    }
  ]
}
