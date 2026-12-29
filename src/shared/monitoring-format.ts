import { ALERT_TIMING } from './monitoring-labels'
import type {
  FeatureAdoptionKey,
  IncidentDto,
  IncidentViewFilter,
  MonitoringTrendsDto,
  PlatformTrendDay,
  QuietMaintenanceWindowDto,
  SystemServiceDto,
  SystemServiceStatus,
  WatchAiStatus
} from './monitoring-schemas'
import type { SystemCronRunStatus, SystemErrorSource } from './platform-schemas'
import { formatNumberId } from './format'

const relativeTime = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' })

export function formatAgo(value: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(value)) / 60_000))
  if (minutes < 1) return 'baru saja'
  if (minutes < 60) return relativeTime.format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return relativeTime.format(-hours, 'hour')
  return relativeTime.format(-Math.floor(hours / 24), 'day')
}

export function formatDuration(durationMs: number): string {
  if (durationMs < 1000) return `${formatNumberId(durationMs)} md`
  return `${formatNumberId(Math.round(durationMs / 100) / 10)} detik`
}

export function compareWithBefore(current: number, before: number, beforeLabel: string): string {
  if (current === before) return `Sama dengan ${beforeLabel}`
  return `${beforeLabel.charAt(0).toUpperCase()}${beforeLabel.slice(1)}: ${formatNumberId(before)}`
}

export const INCIDENT_VIEW_EMPTY: Record<
  IncidentViewFilter,
  { title: string; description: string }
> = {
  active: {
    title: 'Tidak ada masalah aktif',
    description: 'Toko dan layanan berjalan normal. Pemeriksaan otomatis tetap berjalan.'
  },
  open: {
    title: 'Tidak ada yang menunggu ditangani',
    description: 'Masalah baru akan muncul di sini dan di lonceng.'
  },
  acknowledged: {
    title: 'Tidak ada yang sedang ditangani',
    description: 'Masalah yang kamu tandai ditangani akan pindah ke sini sampai pulih.'
  },
  resolved: {
    title: 'Belum ada masalah yang pulih',
    description: 'Masalah selesai dengan sendirinya setelah kondisinya kembali normal.'
  }
}

export function describeEmailStatus(incident: IncidentDto): string {
  if (incident.severity === 'info') return 'Catatan tidak dikirim lewat email'
  if (incident.emailedAt) return 'Sudah dikirim ke emailmu'
  if (incident.status !== 'open') return 'Tidak perlu dikirim'
  if (incident.seen) return 'Tidak dikirim karena sudah kamu lihat'
  const minutes =
    incident.severity === 'critical'
      ? ALERT_TIMING.criticalGraceMinutes
      : ALERT_TIMING.warningGraceMinutes
  return `Dikirim bila belum kamu lihat dalam ${minutes} menit`
}

export const SERVICE_LABELS: Record<SystemServiceDto['key'], string> = {
  database: 'Database',
  cache: 'Penyimpanan cepat',
  schedule: 'Jadwal otomatis',
  email: 'Pengiriman email',
  assistant: 'Asisten AI'
}

export const SERVICE_STATUS_LABELS: Record<SystemServiceStatus, string> = {
  ok: 'Normal',
  degraded: 'Terganggu',
  unconfigured: 'Belum diatur',
  late: 'Terlambat',
  paused: 'Dijeda'
}

export const WATCH_AI_LABELS: Record<WatchAiStatus, string> = {
  not_needed: 'Tidak ada masalah baru untuk dianalisis',
  completed: 'Analisis ditulis AI',
  paused: 'AI dijeda, memakai teks bawaan',
  unavailable: 'AI tidak tersedia, memakai teks bawaan'
}

export const CRON_STATUS_LABELS: Record<SystemCronRunStatus, string> = {
  completed: 'Selesai',
  failed: 'Gagal',
  skipped_maintenance: 'Dilewati, sedang pemeliharaan'
}

export const ERROR_SOURCE_LABELS: Record<SystemErrorSource, string> = {
  server_api: 'Server',
  client_ui: 'Halaman',
  email_resend: 'Email',
  worker: 'Worker'
}

const CRON_LABELS: Record<string, string> = {
  '*/5 * * * *': 'Tiap 5 menit',
  '0 18 * * *': 'Harian, 01.00 WIB'
}

export function formatCronLabel(expression: string): string {
  return CRON_LABELS[expression] ?? expression
}

export type TrendMetric =
  | 'storesSelling'
  | 'newStores'
  | 'aiCompleted'
  | 'aiFailed'
  | 'tokens'
  | 'errors'

export function sumTrend(series: readonly PlatformTrendDay[], metric: TrendMetric): number {
  return series.reduce((sum, day) => sum + day[metric], 0)
}

export function peakTrendDay(
  series: readonly PlatformTrendDay[],
  metric: TrendMetric
): PlatformTrendDay | null {
  let peak: PlatformTrendDay | null = null
  for (const day of series) {
    if (day[metric] > 0 && (!peak || day[metric] > peak[metric])) peak = day
  }
  return peak
}

export function sharePercent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

export function journeySteps(journey: MonitoringTrendsDto['journey']) {
  const steps = [
    { id: 'registered', label: 'Terdaftar', value: journey.registered },
    { id: 'withMenu', label: 'Sudah punya menu', value: journey.withMenu },
    { id: 'withSale', label: 'Pernah berjualan', value: journey.withSale },
    { id: 'sellingLast7Days', label: 'Berjualan 7 hari terakhir', value: journey.sellingLast7Days }
  ]
  return steps.map((step) => ({ ...step, percent: sharePercent(step.value, journey.registered) }))
}

export function journeyInsight(journey: MonitoringTrendsDto['journey']): string | null {
  const steps = journeySteps(journey)
  let widest: { label: string; lost: number } | null = null
  for (let index = 1; index < steps.length; index += 1) {
    const lost = steps[index - 1].value - steps[index].value
    if (lost > 0 && (!widest || lost > widest.lost)) {
      widest = { label: steps[index].label.toLowerCase(), lost }
    }
  }
  return widest
    ? `Paling banyak berhenti sebelum tahap ${widest.label}: ${formatNumberId(widest.lost)} toko`
    : null
}

export const FEATURE_ADOPTION_LABELS: Record<FeatureAdoptionKey, string> = {
  pos: 'Kasir',
  catalog: 'Menu & Bahan',
  promos: 'Promo',
  imports: 'Impor Data',
  purchase_orders: 'Belanja Stok',
  assistant: 'Asisten AI'
}

export function computeQuietMaintenanceWindow(
  hourlyRows: ReadonlyArray<{ hour: number; count: number }>,
  spanHours = 3
): QuietMaintenanceWindowDto | null {
  const byHour = Array.from({ length: 24 }, () => 0)
  let totalTransactions = 0
  for (const row of hourlyRows) {
    if (row.hour >= 0 && row.hour < 24 && row.count > 0) {
      byHour[row.hour] += row.count
      totalTransactions += row.count
    }
  }
  if (totalTransactions === 0) return null

  let bestStart = 1
  let bestCount = Number.POSITIVE_INFINITY
  for (let start = 0; start < 24; start += 1) {
    let windowCount = 0
    for (let offset = 0; offset < spanHours; offset += 1) {
      windowCount += byHour[(start + offset) % 24]
    }
    if (windowCount < bestCount) {
      bestCount = windowCount
      bestStart = start
    }
  }
  return {
    startHour: bestStart,
    endHour: (bestStart + spanHours) % 24,
    sharePercent: Math.round((bestCount / totalTransactions) * 1000) / 10,
    totalTransactions
  }
}

export function formatQuietWindowHint(window: QuietMaintenanceWindowDto | null): string | null {
  if (!window) return null
  const pad = (hour: number) => `${String(hour).padStart(2, '0')}.00`
  return `Jam paling sepi di seluruh toko: ${pad(window.startHour)}–${pad(window.endHour)} WIB (${window.sharePercent}% dari ${formatNumberId(window.totalTransactions)} transaksi). Cocok untuk jadwal pemeliharaan.`
}

export function featureAdoptionInsight(
  adoption: MonitoringTrendsDto['featureAdoption']
): string | null {
  if (adoption.activeStores === 0 || adoption.items.length === 0) return null
  const sorted = [...adoption.items].sort((a, b) => b.percent - a.percent)
  const top = sorted[0]
  const low = sorted.at(-1)
  if (!top || top.stores === 0) return null
  if (!low || low.key === top.key) {
    return `${FEATURE_ADOPTION_LABELS[top.key]} paling banyak dipakai (${top.percent}% toko aktif)`
  }
  return `${FEATURE_ADOPTION_LABELS[top.key]} dipakai ${top.percent}% toko aktif, sedangkan ${FEATURE_ADOPTION_LABELS[low.key]} baru ${low.percent}%`
}

export function aiResponsesInsight(responses: MonitoringTrendsDto['aiResponses']): string | null {
  if (responses.total === 0) return null
  const accepted = responses.approved + responses.modified
  return `${sharePercent(accepted, responses.total)}% dari ${formatNumberId(responses.total)} saran asisten diterima pemilik`
}
