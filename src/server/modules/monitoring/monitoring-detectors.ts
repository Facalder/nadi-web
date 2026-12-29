import 'server-only'
import { formatNumberId } from '@/shared/format'
import { WATCH_LIMITS } from '@/shared/monitoring-labels'
import type { IncidentKind, IncidentSeverity } from '@/shared/monitoring-schemas'
import { percentOf, toDraft } from './monitoring-draft'
import { detectStoreIncidents } from './monitoring-store-detectors'
import type { IncidentDraft, WatchSignals } from './monitoring.types'

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS

export const SLOW_INCIDENT_KINDS: ReadonlySet<IncidentKind> = new Set([
  'store_no_menu',
  'store_high_void',
  'store_sales_stopped',
  'store_ai_failing',
  'store_import_failing',
  'system_token_spike'
])

function detectScheduleIncidents(signals: WatchSignals): IncidentDraft[] {
  const drafts: IncidentDraft[] = []
  const runs = signals.system.cronRuns
  const firstOk = runs.findIndex((run) => run.status !== 'failed')
  const failedStreak = firstOk === -1 ? runs.length : firstOk
  if (failedStreak > 0) {
    const code = runs[0]?.errorCode ?? 'TIDAK_DIKETAHUI'
    drafts.push(
      toDraft('system_cron_failed', {
        severity: failedStreak >= WATCH_LIMITS.cronCriticalFailures ? 'critical' : 'warning',
        title: 'Jadwal otomatis gagal dijalankan',
        summary: `Gagal ${failedStreak} kali berturut-turut dengan kode ${code}.`,
        cause: 'Pemeriksaan toko atau alur otomatis berhenti di tengah jalan.',
        action: 'Periksa log server untuk kode ini lalu jalankan ulang setelah diperbaiki.',
        metrics: { gagal_berturut: failedStreak, kode: code }
      })
    )
  }

  const hourAgo = signals.now.getTime() - HOUR_MS
  let longestGap = 0
  for (let index = 0; index < runs.length - 1; index += 1) {
    const newer = runs[index]!.startedAt.getTime()
    const older = runs[index + 1]!.startedAt.getTime()
    if (newer >= hourAgo) longestGap = Math.max(longestGap, newer - older)
  }
  const sinceLast = runs[0] ? signals.now.getTime() - runs[0].startedAt.getTime() : 0
  const gapMinutes = Math.floor(Math.max(longestGap, sinceLast) / MINUTE_MS)
  if (gapMinutes > WATCH_LIMITS.cronGapMinutes) {
    drafts.push(
      toDraft('system_cron_gap', {
        severity: 'warning',
        title: 'Jadwal otomatis sempat berhenti',
        summary: `Tidak ada pemeriksaan selama ${formatNumberId(gapMinutes)} menit.`,
        cause: 'Pemicu jadwal di Cloudflare atau server sempat tidak merespons.',
        action: 'Periksa status Cloudflare dan riwayat jadwal di Kesehatan Sistem.',
        metrics: { jeda_menit: gapMinutes }
      })
    )
  }
  return drafts
}

function detectErrorIncidents(signals: WatchSignals): IncidentDraft[] {
  const drafts: IncidentDraft[] = []
  const { errors } = signals.system
  const serverErrors = errors.filter(
    (row) => (row.source === 'server_api' || row.source === 'worker') && row.recentCount > 0
  )
  const serverTotal = serverErrors.reduce((sum, row) => sum + row.recentCount, 0)
  if (serverTotal >= WATCH_LIMITS.apiErrorsWarning) {
    const top = [...serverErrors].sort((a, b) => b.recentCount - a.recentCount)[0]!
    drafts.push(
      toDraft('system_api_errors', {
        severity: serverTotal >= WATCH_LIMITS.apiErrorsCritical ? 'critical' : 'warning',
        title: `Server gagal ${formatNumberId(serverTotal)} kali dalam ${WATCH_LIMITS.apiErrorWindowMinutes} menit`,
        summary: `Paling sering di ${top.routePattern} dengan kode ${top.code}.`,
        cause: 'Biasanya karena database, layanan luar, atau rilis terbaru.',
        action: 'Cocokkan waktunya dengan rilis terakhir, lalu periksa log server untuk kode ini.',
        metrics: {
          kegagalan: serverTotal,
          jendela_menit: WATCH_LIMITS.apiErrorWindowMinutes,
          rute_teratas: top.routePattern,
          kode_teratas: top.code
        }
      })
    )
  }

  const pageErrors = errors.filter((row) => row.source === 'client_ui')
  const pageTotal = pageErrors.reduce((sum, row) => sum + row.hourCount, 0)
  if (pageTotal >= WATCH_LIMITS.clientErrors) {
    const top = pageErrors[0]!
    drafts.push(
      toDraft('system_client_errors', {
        severity: 'warning',
        title: 'Halaman sering gagal dibuka pengguna',
        summary: `${formatNumberId(pageTotal)} kegagalan dalam 1 jam, terbanyak di ${top.routePattern}.`,
        cause: 'Sering terjadi setelah rilis baru saat pengguna masih memakai versi lama.',
        action: 'Buka halaman itu dan pastikan rilis terakhir berjalan normal.',
        metrics: { kegagalan: pageTotal, rute_teratas: top.routePattern, kode_teratas: top.code }
      })
    )
  }

  const emailErrors = errors.filter((row) => row.source === 'email_resend')
  const emailTotal = emailErrors.reduce((sum, row) => sum + row.hourCount, 0)
  if (emailTotal >= WATCH_LIMITS.emailFailures) {
    const top = emailErrors[0]!
    drafts.push(
      toDraft('system_email_failing', {
        severity: 'warning',
        title: 'Email gagal terkirim',
        summary: `${formatNumberId(emailTotal)} kegagalan dalam 1 jam dengan kode ${top.code}.`,
        cause: 'Kuota Resend habis, domain pengirim bermasalah, atau kunci API ditolak.',
        action: 'Periksa kuota dan status domain di Resend. Email verifikasi ikut terdampak.',
        metrics: { kegagalan: emailTotal, kode_teratas: top.code }
      })
    )
  }
  return drafts
}

function detectAssistantIncidents(signals: WatchSignals): IncidentDraft[] {
  const drafts: IncidentDraft[] = []
  const { aiRuns, backlog } = signals.system
  const finished = aiRuns.completed + aiRuns.failed
  const failedPercent = percentOf(aiRuns.failed, finished)
  if (
    finished >= WATCH_LIMITS.aiMinFinished &&
    failedPercent >= WATCH_LIMITS.aiFailureWarningPercent
  ) {
    drafts.push(
      toDraft('system_ai_failing', {
        severity: failedPercent >= WATCH_LIMITS.aiFailureCriticalPercent ? 'critical' : 'warning',
        title: `${failedPercent}% pemeriksaan asisten gagal`,
        summary: `${aiRuns.failed} dari ${finished} pemeriksaan gagal dalam 1 jam terakhir.`,
        cause: 'Penyedia model kemungkinan sedang terganggu atau kuotanya habis.',
        action: 'Periksa OpenRouter. Jeda asisten dari Kontrol Platform bila berlanjut.',
        metrics: { gagal: aiRuns.failed, selesai: finished, persen_gagal: failedPercent }
      })
    )
  }

  if (signals.tokens) {
    const average = Math.round(signals.tokens.previous7d / 7)
    const { last24h } = signals.tokens
    const spiking = average > 0 && last24h >= average * WATCH_LIMITS.tokenSpikeRatio
    if (spiking && last24h >= WATCH_LIMITS.tokenSpikeMinimum) {
      const ratio = Math.round(last24h / average)
      drafts.push(
        toDraft('system_token_spike', {
          severity: 'warning',
          title: 'Pemakaian asisten melonjak',
          summary: `${formatNumberId(last24h)} token dalam 24 jam, sekitar ${ratio} kali rata-rata harian.`,
          cause: 'Ada toko yang memakai asisten jauh lebih sering atau pemeriksaan berulang.',
          action: 'Periksa pemakaian per model di Kesehatan Sistem dan pastikan biayanya wajar.',
          metrics: { token_24_jam: last24h, rata_rata_harian: average, kali_lipat: ratio }
        })
      )
    }
  }

  const backlogExpected = signals.maintenanceActive || signals.aiPaused
  if (!backlogExpected && backlog.stores >= WATCH_LIMITS.backlogStores) {
    const oldest = backlog.oldestDueAt ?? signals.now.getTime()
    const waitingMinutes = Math.floor((signals.now.getTime() - oldest) / MINUTE_MS)
    drafts.push(
      toDraft('system_scan_backlog', {
        severity: 'warning',
        title: `Pemeriksaan ${formatNumberId(backlog.stores)} toko tertunda`,
        summary: `Yang terlama sudah menunggu ${formatNumberId(waitingMinutes)} menit.`,
        cause: 'Jumlah toko yang jatuh tempo melebihi kapasitas satu kali jadwal.',
        action: 'Pantau 30 menit ke depan. Bila bertambah, periksa durasi jadwal otomatis.',
        metrics: { toko_menunggu: backlog.stores, terlama_menit: waitingMinutes }
      })
    )
  }
  return drafts
}

export function detectIncidents(signals: WatchSignals): IncidentDraft[] {
  return [
    ...(signals.stores ? detectStoreIncidents(signals.stores, signals.now, signals.today) : []),
    ...detectScheduleIncidents(signals),
    ...detectErrorIncidents(signals),
    ...detectAssistantIncidents(signals)
  ]
}

const SEVERITY_ORDER: Record<IncidentSeverity, number> = { info: 0, warning: 1, critical: 2 }

export function isEscalation(previous: IncidentSeverity, next: IncidentSeverity): boolean {
  return SEVERITY_ORDER[next] > SEVERITY_ORDER[previous]
}

export function compareIncidentPriority(
  left: { severity: IncidentSeverity; openedAt: Date },
  right: { severity: IncidentSeverity; openedAt: Date }
): number {
  const bySeverity = SEVERITY_ORDER[right.severity] - SEVERITY_ORDER[left.severity]
  return bySeverity !== 0 ? bySeverity : right.openedAt.getTime() - left.openedAt.getTime()
}
