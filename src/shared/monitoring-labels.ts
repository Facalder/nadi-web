import type { IncidentKind, IncidentScope, IncidentSeverity } from './monitoring-schemas'

export const WATCH_LIMITS = {
  newStoreMinDays: 3,
  newStoreMaxDays: 30,
  voidMinTransactions: 10,
  voidWarningPercent: 25,
  voidCriticalPercent: 50,
  salesStoppedDays: 3,
  salesHistoryDays: 7,
  salesHistoryMinDays: 3,
  storeAiFailures: 3,
  storeImportFailures: 2,
  cronCriticalFailures: 3,
  cronGapMinutes: 20,
  apiErrorWindowMinutes: 15,
  apiErrorsWarning: 10,
  apiErrorsCritical: 50,
  clientErrors: 20,
  emailFailures: 3,
  aiMinFinished: 5,
  aiFailureWarningPercent: 50,
  aiFailureCriticalPercent: 90,
  tokenSpikeRatio: 3,
  tokenSpikeMinimum: 200_000,
  backlogMinutes: 60,
  backlogStores: 3
} as const

export const ALERT_TIMING = {
  storeCheckMinutes: 30,
  systemClearMinutes: 15,
  reopenHours: 24,
  criticalGraceMinutes: 10,
  warningGraceMinutes: 30,
  emailGapMinutes: 30,
  reminderHours: 24,
  maxEmailsPerIncident: 3,
  watchLateMinutes: 20
} as const

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  critical: 'Kritis',
  warning: 'Perlu dicek',
  info: 'Catatan'
}

export const INCIDENT_SCOPE_LABELS: Record<IncidentScope, string> = {
  store: 'Toko',
  system: 'Sistem'
}

export const INCIDENT_KIND_LABELS: Record<IncidentKind, string> = {
  store_no_menu: 'Toko belum punya menu',
  store_high_void: 'Transaksi batal tinggi',
  store_sales_stopped: 'Penjualan berhenti',
  store_ai_failing: 'Asisten toko gagal',
  store_import_failing: 'Impor data gagal',
  system_cron_failed: 'Jadwal otomatis gagal',
  system_cron_gap: 'Jadwal otomatis sempat berhenti',
  system_api_errors: 'Server sering gagal',
  system_client_errors: 'Halaman sering gagal dibuka',
  system_email_failing: 'Email gagal terkirim',
  system_ai_failing: 'Asisten gagal di banyak toko',
  system_token_spike: 'Pemakaian asisten melonjak',
  system_scan_backlog: 'Pemeriksaan toko tertunda'
}

export const INCIDENT_RULE_TEXT: Record<IncidentKind, string> = {
  store_no_menu: `Toko berumur ${WATCH_LIMITS.newStoreMinDays} sampai ${WATCH_LIMITS.newStoreMaxDays} hari dan belum punya menu.`,
  store_high_void: `Minimal ${WATCH_LIMITS.voidWarningPercent}% dari setidaknya ${WATCH_LIMITS.voidMinTransactions} transaksi batal dalam 7 hari. Kritis mulai ${WATCH_LIMITS.voidCriticalPercent}%.`,
  store_sales_stopped: `Toko biasanya berjualan, lalu tidak ada penjualan selama ${WATCH_LIMITS.salesStoppedDays} hari penuh.`,
  store_ai_failing: `Pemeriksaan asisten gagal minimal ${WATCH_LIMITS.storeAiFailures} kali dalam 24 jam dan yang terakhir masih gagal.`,
  store_import_failing: `Minimal ${WATCH_LIMITS.storeImportFailures} impor gagal dalam 24 jam tanpa satu pun yang berhasil.`,
  system_cron_failed: `Jadwal terakhir gagal. Kritis bila gagal ${WATCH_LIMITS.cronCriticalFailures} kali berturut-turut.`,
  system_cron_gap: `Jadwal tidak berjalan lebih dari ${WATCH_LIMITS.cronGapMinutes} menit dalam 1 jam terakhir.`,
  system_api_errors: `Minimal ${WATCH_LIMITS.apiErrorsWarning} kegagalan server dalam ${WATCH_LIMITS.apiErrorWindowMinutes} menit. Kritis mulai ${WATCH_LIMITS.apiErrorsCritical}.`,
  system_client_errors: `Minimal ${WATCH_LIMITS.clientErrors} kegagalan halaman dalam 1 jam.`,
  system_email_failing: `Minimal ${WATCH_LIMITS.emailFailures} email gagal terkirim dalam 1 jam.`,
  system_ai_failing: `Minimal ${WATCH_LIMITS.aiFailureWarningPercent}% dari setidaknya ${WATCH_LIMITS.aiMinFinished} pemeriksaan gagal dalam 1 jam. Kritis mulai ${WATCH_LIMITS.aiFailureCriticalPercent}%.`,
  system_token_spike: `Token 24 jam terakhir minimal ${WATCH_LIMITS.tokenSpikeRatio} kali rata-rata 7 hari sebelumnya.`,
  system_scan_backlog: `Minimal ${WATCH_LIMITS.backlogStores} toko menunggu pemeriksaan lebih dari ${WATCH_LIMITS.backlogMinutes} menit.`
}

export function incidentScopeOf(kind: IncidentKind): IncidentScope {
  return kind.startsWith('store_') ? 'store' : 'system'
}
