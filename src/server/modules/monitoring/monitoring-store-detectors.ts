import 'server-only'
import { formatNumberId } from '@/shared/format'
import { WATCH_LIMITS } from '@/shared/monitoring-labels'
import { percentOf, toDraft } from './monitoring-draft'
import type { IncidentDraft, StoreSignals } from './monitoring.types'

const DAY_MS = 86_400_000

export function detectStoreIncidents(
  stores: StoreSignals,
  now: Date,
  today: string
): IncidentDraft[] {
  const drafts: IncidentDraft[] = []

  for (const store of stores.withoutMenu) {
    const ageDays = Math.floor((now.getTime() - store.createdAt.getTime()) / DAY_MS)
    drafts.push(
      toDraft(
        'store_no_menu',
        {
          severity: 'info',
          title: `${store.workspaceName} belum punya menu`,
          summary: `Toko dibuat ${ageDays} hari lalu dan belum mengisi satu pun menu.`,
          cause: 'Pemilik kemungkinan berhenti di langkah awal setelah mendaftar.',
          action: 'Hubungi pemilik dan tawarkan paket menu contoh atau impor dari berkas.',
          metrics: { umur_hari: ageDays, jumlah_menu: 0 }
        },
        store
      )
    )
  }

  for (const store of stores.voids) {
    const ratio = percentOf(store.voided, store.total)
    if (store.total < WATCH_LIMITS.voidMinTransactions || ratio < WATCH_LIMITS.voidWarningPercent) {
      continue
    }
    drafts.push(
      toDraft(
        'store_high_void',
        {
          severity: ratio >= WATCH_LIMITS.voidCriticalPercent ? 'critical' : 'warning',
          title: `${ratio}% transaksi ${store.workspaceName} dibatalkan`,
          summary: `${formatNumberId(store.voided)} dari ${formatNumberId(store.total)} transaksi batal dalam 7 hari terakhir.`,
          cause: 'Bisa karena kasir salah input, latihan memakai data asli, atau penyalahgunaan.',
          action: 'Minta pemilik memeriksa alasan pembatalan di riwayat transaksi.',
          metrics: { transaksi: store.total, dibatalkan: store.voided, persen_batal: ratio }
        },
        store
      )
    )
  }

  for (const store of stores.salesStopped) {
    if (store.sellingDays < WATCH_LIMITS.salesHistoryMinDays) continue
    const idleDays = Math.round((Date.parse(today) - Date.parse(store.lastSaleDate)) / DAY_MS)
    drafts.push(
      toDraft(
        'store_sales_stopped',
        {
          severity: 'warning',
          title: `${store.workspaceName} berhenti mencatat penjualan`,
          summary: `Penjualan terakhir ${idleDays} hari lalu. Sebelumnya berjualan ${store.sellingDays} hari dalam seminggu.`,
          cause: 'Toko mungkin libur, terkendala di kasir, atau pindah ke cara lain.',
          action: 'Tanyakan kepada pemilik apakah ada kendala saat memakai kasir.',
          metrics: { hari_tanpa_penjualan: idleDays, hari_jualan_sebelumnya: store.sellingDays }
        },
        store
      )
    )
  }

  for (const store of stores.aiRuns) {
    const lastStillFailing = (store.lastFailedAt ?? 0) > (store.lastCompletedAt ?? 0)
    if (store.failed < WATCH_LIMITS.storeAiFailures || !lastStillFailing) continue
    drafts.push(
      toDraft(
        'store_ai_failing',
        {
          severity: 'warning',
          title: `Asisten di ${store.workspaceName} terus gagal`,
          summary: `${store.failed} pemeriksaan gagal dalam 24 jam dan yang terakhir belum pulih.`,
          cause: 'Data toko mungkin tidak bisa diproses atau model asisten sedang bermasalah.',
          action: 'Buka detail toko dan cocokkan kode kegagalannya dengan Kesehatan Sistem.',
          metrics: { gagal_24_jam: store.failed, berhasil_24_jam: store.completed }
        },
        store
      )
    )
  }

  for (const store of stores.imports) {
    if (store.failed < WATCH_LIMITS.storeImportFailures || store.committed > 0) continue
    drafts.push(
      toDraft(
        'store_import_failing',
        {
          severity: 'info',
          title: `${store.workspaceName} gagal mengimpor data`,
          summary: `${store.failed} impor gagal dalam 24 jam dan belum ada yang berhasil.`,
          cause: 'Format kolom berkas kemungkinan belum sesuai contoh.',
          action: 'Kirim contoh berkas impor kepada pemilik.',
          metrics: { impor_gagal: store.failed, impor_berhasil: store.committed }
        },
        store
      )
    )
  }

  return drafts
}
