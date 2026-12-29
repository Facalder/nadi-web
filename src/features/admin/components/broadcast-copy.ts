import type {
  AdminPlatformControlsDto,
  BroadcastContentInput,
  BroadcastDto,
  BroadcastKind
} from '../types'

export const BROADCAST_KIND_LABELS: Record<BroadcastKind, string> = {
  maintenance: 'Pemeliharaan',
  service_info: 'Info penting layanan',
  product_update: 'Kabar fitur baru'
}

export const BROADCAST_KIND_SHORT: Record<BroadcastKind, string> = {
  maintenance: 'Pemeliharaan',
  service_info: 'Info layanan',
  product_update: 'Fitur baru'
}

export const BROADCAST_TEMPLATES: Record<BroadcastKind, { subject: string; message: string }> = {
  maintenance: {
    subject: 'Jadwal pemeliharaan Nadi Web',
    message: [
      'Kami akan memperbarui sistem Nadi Web pada [hari, tanggal] pukul [jam mulai] sampai [jam selesai] WIB.',
      'Selama pemeliharaan berlangsung, kasir belum bisa menyimpan transaksi sementara. Data tokomu tetap aman.',
      'Mohon selesaikan transaksi yang sedang berjalan sebelum waktu mulai.'
    ].join('\n\n')
  },
  service_info: {
    subject: 'Informasi penting layanan Nadi Web',
    message: [
      'Ada pembaruan layanan yang perlu kamu ketahui untuk operasional tokomu.',
      '[Jelaskan perubahan utama dan dampaknya untuk pemilik toko atau kasir.]',
      'Jika ada kendala, hubungi tim bantuan dari menu Bantuan di dasbor.'
    ].join('\n\n')
  },
  product_update: {
    subject: 'Pembaruan baru di Nadi Web',
    message: [
      'Kami menambahkan peningkatan baru agar pengelolaan tokomu lebih cepat.',
      '[Sebutkan 1 sampai 3 perubahan utama dan manfaat langsungnya.]',
      'Buka Nadi Web untuk langsung mencobanya di tokomu.'
    ].join('\n\n')
  }
}

export function templateForKind(
  kind: BroadcastKind,
  controls: AdminPlatformControlsDto | undefined
): Pick<BroadcastContentInput, 'subject' | 'message'> {
  if (kind === 'maintenance' && controls) {
    const scheduled = buildMaintenanceDraft(controls)
    if (scheduled) return scheduled
  }
  return BROADCAST_TEMPLATES[kind]
}

const wibFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
})

function formatWib(iso: string): string {
  return `${wibFormatter.format(new Date(iso))} WIB`
}

export function buildMaintenanceDraft(
  controls: AdminPlatformControlsDto
): { subject: string; message: string } | null {
  const startAt = controls.maintenanceScheduledStartAt
  if (!startAt || !controls.maintenanceScheduledMode) return null
  const impact =
    controls.maintenanceScheduledMode === 'read_only'
      ? 'Selama pemeliharaan, data tetap bisa dilihat, tetapi transaksi dan perubahan belum bisa disimpan.'
      : 'Selama pemeliharaan, Nadi Web dan kasir belum bisa dibuka.'
  const schedule = controls.maintenanceEstimatedEndAt
    ? `Mulai: ${formatWib(startAt)}\nPerkiraan selesai: ${formatWib(controls.maintenanceEstimatedEndAt)}`
    : `Mulai: ${formatWib(startAt)}`
  return {
    subject: 'Jadwal pemeliharaan Nadi Web',
    message: [
      'Kami akan memperbarui sistem Nadi Web pada jadwal berikut.',
      schedule,
      `${impact} Data tokomu tetap aman.`,
      controls.maintenanceMessage ?? 'Selesaikan transaksi yang berjalan sebelum waktu mulai.'
    ].join('\n\n')
  }
}

export function describeDelay(item: BroadcastDto): string | null {
  if (item.status !== 'sending' || !item.lastErrorCode) return null
  if (item.lastErrorCode === 'daily_quota_exceeded') {
    return 'Batas email harian habis. Sisanya dilanjutkan otomatis setelah pukul 07.00 WIB.'
  }
  if (item.lastErrorCode === 'monthly_quota_exceeded') {
    return 'Batas email bulanan habis. Tambah kuota Resend agar sisanya terkirim.'
  }
  if (item.lastErrorCode === 'RESEND_API_KEY_MISSING') {
    return 'Layanan email belum diatur. Isi kunci Resend agar pengiriman berjalan.'
  }
  return `Pengiriman tertunda dan dicoba lagi otomatis (${item.lastErrorCode}).`
}
