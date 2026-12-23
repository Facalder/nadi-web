export type RoleGroup = 'all' | 'headline' | 'body' | 'technical'
export type FrameWidth = 'mobile' | 'medium' | 'full'

export type TypeSpecimen = {
  id: string
  group: Exclude<RoleGroup, 'all'>
  role: string
  tokenClass: string
  fontLabel: string
  weightLabel: string
  metrics: string
  sample: string
}

export const SPECIMENS: TypeSpecimen[] = [
  {
    id: 'display',
    group: 'headline',
    role: 'Display utama',
    tokenClass: 'type-display',
    fontLabel: 'Allo',
    weightLabel: '700 Bold',
    metrics: 'clamp(2.25rem, 1.5rem + 2.8vw, 3.5rem) / 1.08 / 0em',
    sample: 'Kendali stok dan kasir dalam satu alur kerja'
  },
  {
    id: 'headline',
    group: 'headline',
    role: 'Headline seksi',
    tokenClass: 'type-headline',
    fontLabel: 'Allo',
    weightLabel: '700 Bold',
    metrics: 'clamp(1.75rem, 1.25rem + 1.8vw, 2.5rem) / 1.12 / 0em',
    sample: 'Ringkasan pengadaan cabang harian'
  },
  {
    id: 'heading',
    group: 'headline',
    role: 'Heading modul',
    tokenClass: 'type-heading',
    fontLabel: 'Allo',
    weightLabel: '600 SemiBold',
    metrics: 'clamp(1.375rem, 1.05rem + 1.1vw, 1.875rem) / 1.18 / 0em',
    sample: 'Persetujuan pesanan menunggu tinjauan'
  },
  {
    id: 'title',
    group: 'headline',
    role: 'Title komponen',
    tokenClass: 'type-title',
    fontLabel: 'Allo',
    weightLabel: '600 SemiBold',
    metrics: 'clamp(1.0625rem, 0.98rem + 0.35vw, 1.25rem) / 1.25 / 0em',
    sample: 'Daftar barang mendekati batas aman gudang'
  },
  {
    id: 'lead',
    group: 'body',
    role: 'Paragraf pengantar',
    tokenClass: 'type-lead prose-measure',
    fontLabel: 'Inter Variable',
    weightLabel: '400 Regular',
    metrics: 'clamp(1.0625rem, 0.98rem + 0.35vw, 1.25rem) / 1.55 / -0.005em',
    sample:
      'Setiap pengajuan pembelian otomatis memeriksa sisa stok gudang dan batas persetujuan manajer sebelum diteruskan ke pemasok.'
  },
  {
    id: 'body',
    group: 'body',
    role: 'Body text utama',
    tokenClass: 'type-body prose-measure',
    fontLabel: 'Inter Variable',
    weightLabel: '400 Regular',
    metrics: '1rem (16px) / 1.6 / 0em',
    sample:
      'Data penjualan dari seluruh titik kasir disinkronkan berkala ke basis data D1 agar penghitungan ulang kebutuhan stok tetap konsisten pada setiap pergantian shift.'
  },
  {
    id: 'body-sm',
    group: 'body',
    role: 'Body ringkas',
    tokenClass: 'type-body-sm prose-measure',
    fontLabel: 'Inter Variable',
    weightLabel: '400 Regular',
    metrics: '0.875rem (14px) / 1.5 / 0.005em',
    sample:
      'Perubahan batas nominal berlaku mulai pemindaian terjadwal berikutnya untuk seluruh cabang aktif.'
  },
  {
    id: 'label',
    group: 'body',
    role: 'Label kontrol',
    tokenClass: 'type-label',
    fontLabel: 'Inter Variable',
    weightLabel: '500 Medium',
    metrics: '0.875rem (14px) / 1.35 / 0.005em',
    sample: 'Batas nilai persetujuan manajer (IDR)'
  },
  {
    id: 'caption',
    group: 'body',
    role: 'Catatan dan metadata',
    tokenClass: 'type-caption text-muted-foreground',
    fontLabel: 'Inter Variable',
    weightLabel: '400 Regular',
    metrics: '0.8125rem (13px) / 1.45 / 0.01em',
    sample: 'Diperbarui oleh operator gudang pada 23 Des 2026 pukul 14:00 WIB'
  },
  {
    id: 'mono',
    group: 'technical',
    role: 'Pengidentifikasi teknis',
    tokenClass: 'type-mono text-sm',
    fontLabel: 'IBM Plex Mono',
    weightLabel: '400 Regular',
    metrics: 'tabular-nums lining-nums / 0em',
    sample: 'PO-20261223-084 / d1:nadi-prod-db / 14:05:22 WIB'
  },
  {
    id: 'numeric',
    group: 'technical',
    role: 'Angka tabular',
    tokenClass: 'type-body type-numeric font-medium',
    fontLabel: 'Inter Variable',
    weightLabel: '500 Medium',
    metrics: 'tabular-nums lining-nums',
    sample: 'Rp 12.450.000   |   180 unit   |   98,4%'
  }
]

export const FRAME_CLASSES: Record<FrameWidth, string> = {
  mobile: 'max-w-[320px]',
  medium: 'max-w-[640px]',
  full: 'max-w-5xl'
}

export const ALLO_WEIGHTS = [
  { weightClass: 'font-normal', label: '400 Regular' },
  { weightClass: 'font-medium', label: '500 Medium' },
  { weightClass: 'font-semibold', label: '600 SemiBold (Heading & Title)' },
  { weightClass: 'font-bold', label: '700 Bold (Headline POS)' }
]

export const INTER_WEIGHTS = [
  { weightClass: 'font-normal', label: '400 Regular (Body)' },
  { weightClass: 'font-medium', label: '500 Medium (Label)' },
  { weightClass: 'font-semibold', label: '600 SemiBold' },
  { weightClass: 'font-bold', label: '700 Bold' }
]
