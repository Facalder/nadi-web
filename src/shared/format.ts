import type {
  AiActionType,
  AiProposalStatus,
  AuditEventCategory,
  BusinessType,
  CalendarEventCategory,
  CashflowCategory,
  CashflowEntryType,
  CustomerSegment,
  ImportStatus,
  ImportType,
  PosOrderType,
  PosPaymentMethod,
  ProductItemType,
  ProductUnit,
  PromoType,
  PurchaseOrderStatus,
  TrashEntityType,
  WorkspaceStatus
} from './enums'
import type { Permission } from './permissions'

const idrFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

const idrCompactFormatter = new Intl.NumberFormat('id-ID', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumFractionDigits: 1
})

const numberFormatter = new Intl.NumberFormat('id-ID')

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
})

const wibDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})

export function formatBusinessDateKey(date: Date): string {
  return wibDateKeyFormatter.format(date)
}

function withRupiahSymbol(formatter: Intl.NumberFormat, amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0
  const text = `Rp${formatter.format(Math.abs(value))}`
  return value < 0 ? `-${text}` : text
}

export function formatIdr(amount: number): string {
  return withRupiahSymbol(idrFormatter, amount)
}

export function formatIdrCompact(amount: number): string {
  return withRupiahSymbol(idrCompactFormatter, amount)
}

export function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count)
}

export function formatNumberId(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatDateId(value: string | Date | null | undefined): string {
  if (!value) return 'Belum ada'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return 'Belum ada'
  return dateFormatter.format(date)
}

export function formatDateTimeId(value: string | Date | null | undefined): string {
  if (!value) return 'Belum ada'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return 'Belum ada'
  return dateTimeFormatter.format(date)
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'ND'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

export function cleanParams<T extends Record<string, unknown>>(params: T): Partial<T> {
  const cleaned: Partial<T> = {}
  for (const key of Object.keys(params) as Array<keyof T>) {
    const val = params[key]
    if (val === undefined || val === null || val === '') continue
    cleaned[key] = val
  }
  return cleaned
}

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  coffee_shop: 'Kedai Kopi',
  fashion: 'Fesyen',
  catering: 'Katering',
  retail: 'Toko Ritel',
  culinary: 'Kuliner'
}

export function formatBusinessType(value: string): string {
  return BUSINESS_TYPE_LABELS[value as BusinessType] ?? value
}

export const PRODUCT_UNIT_LABELS: Record<ProductUnit, string> = {
  pcs: 'pcs',
  gram: 'gram',
  ml: 'ml',
  kg: 'kg',
  liter: 'liter',
  porsi: 'porsi'
}

export const PRODUCT_ITEM_TYPE_LABELS: Record<ProductItemType, string> = {
  finished_good: 'Produk Jual',
  raw_material: 'Bahan Baku'
}

export const CUSTOMER_SEGMENT_LABELS: Record<CustomerSegment, string> = {
  new: 'Baru',
  regular: 'Rutin',
  vip: 'VIP',
  dormant: 'Lama Tidak Belanja'
}

export const PAYMENT_METHOD_LABELS: Record<PosPaymentMethod, string> = {
  cash: 'Tunai',
  qris: 'QRIS',
  transfer: 'Transfer',
  card: 'Kartu'
}

export const ORDER_TYPE_LABELS: Record<PosOrderType, string> = {
  dine_in: 'Di Tempat',
  takeaway: 'Bawa Pulang',
  retail: 'Belanja Langsung'
}

export const WORKSPACE_STATUS_LABELS: Record<WorkspaceStatus, string> = {
  active: 'Aktif',
  suspended: 'Nonaktif'
}

export const PROMO_TYPE_LABELS: Record<PromoType, string> = {
  percentage: 'Diskon Persen',
  fixed: 'Potongan Rupiah',
  bundle: 'Paket Hemat'
}

export const PO_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  draft: 'Draf',
  issued: 'Sudah Dikirim',
  received: 'Sudah Diterima',
  cancelled: 'Dibatalkan'
}

export const CASHFLOW_TYPE_LABELS: Record<CashflowEntryType, string> = {
  expense: 'Pengeluaran',
  other_income: 'Pemasukan Lain'
}

export const CASHFLOW_CATEGORY_LABELS: Record<CashflowCategory, string> = {
  bahan_baku: 'Bahan Baku',
  operasional: 'Operasional',
  gaji: 'Gaji',
  marketing: 'Promosi',
  lainnya: 'Lainnya',
  uncategorized: 'Belum Dikategori'
}

export const IMPORT_TYPE_LABELS: Record<ImportType, string> = {
  transactions: 'Transaksi Penjualan',
  products: 'Barang & Stok',
  customers: 'Pelanggan',
  expenses: 'Pengeluaran'
}

export const IMPORT_STATUS_LABELS: Record<ImportStatus, string> = {
  uploaded: 'Terunggah',
  validated: 'Siap Disimpan',
  committed: 'Tersimpan',
  failed: 'Perlu Diperbaiki'
}

export const CALENDAR_CATEGORY_LABELS: Record<CalendarEventCategory, string> = {
  payday: 'Gajian',
  national_holiday: 'Libur Nasional',
  weekend_peak: 'Ramai Akhir Pekan',
  local_event: 'Acara Sekitar'
}

export const AI_ACTION_TYPE_LABELS: Record<AiActionType, string> = {
  po_draft: 'Draf Pesanan Stok',
  promo_draft: 'Draf Promo',
  bundle_draft: 'Draf Paket Hemat',
  customer_followup_draft: 'Draf Pesan Pelanggan',
  expense_categorization: 'Rapikan Kategori Biaya',
  po_issue: 'Kirim Pesanan Stok (PO)',
  promo_activate: 'Aktifkan Promo',
  price_change_apply: 'Ubah Harga Jual',
  customer_blast_simulate: 'Simulasi Kirim Pesan',
  stock_adjustment_apply: 'Sesuaikan Stok'
}

export const AI_PROPOSAL_STATUS_LABELS: Record<AiProposalStatus, string> = {
  draft: 'Saran Ringan',
  dismissed: 'Dilewati',
  pending_approval: 'Menunggu Izin',
  approved: 'Disetujui',
  modified_approved: 'Disetujui dengan Perubahan',
  rejected: 'Ditolak',
  executed: 'Selesai Dijalankan',
  stale_conflict: 'Data Sudah Berubah',
  execution_failed: 'Gagal Dijalankan',
  expired: 'Kedaluwarsa',
  halted_by_kill_switch: 'Dihentikan Sementara'
}

export const AUDIT_CATEGORY_LABELS: Record<AuditEventCategory, string> = {
  auth: 'Akun & Masuk',
  pos: 'Kasir & Stok',
  hitl: 'Asisten & Izin',
  governance: 'Aturan Toko',
  trash: 'Tempat Sampah',
  platform: 'Sistem'
}

export const TRASH_ENTITY_LABELS: Record<TrashEntityType, string> = {
  workspace_role: 'Jabatan',
  workspace_member: 'Karyawan',
  product: 'Barang',
  supplier: 'Pemasok',
  promo: 'Promo',
  purchase_order: 'Pesanan Stok',
  customer: 'Pelanggan',
  cashflow_entry: 'Catatan Uang',
  data_import: 'Berkas Impor',
  media_asset: 'Berkas Media',
  business_calendar_event: 'Agenda Kalender',
  ai_insight: 'Catatan Kondisi',
  ai_action_proposal: 'Saran Asisten',
  customer_message_simulation: 'Simulasi Pesan'
}

export const PERMISSION_LABELS: Record<Permission, string> = {
  'workspace:read': 'Lihat profil toko',
  'workspace:manage': 'Ubah profil & hapus toko',
  'roles:read': 'Lihat daftar jabatan',
  'roles:manage': 'Atur jabatan & izin',
  'members:read': 'Lihat daftar karyawan',
  'members:manage': 'Tambah & kelola karyawan',
  'pos:shift': 'Buka & tutup shift kasir',
  'pos:transact': 'Buat transaksi kasir',
  'pos:void': 'Batalkan transaksi kasir',
  'pos:kitchen': 'Kelola antrean dapur',
  'products:read': 'Lihat barang & stok',
  'products:manage': 'Tambah, ubah & atur stok',
  'suppliers:read': 'Lihat pemasok & PO',
  'suppliers:manage': 'Kelola pemasok & PO',
  'promos:read': 'Lihat promo',
  'promos:manage': 'Buat & ubah promo',
  'customers:read': 'Lihat pelanggan',
  'customers:manage': 'Tambah & ubah pelanggan',
  'cashflow:read': 'Lihat uang masuk & keluar',
  'cashflow:manage': 'Catat & hapus biaya',
  'imports:manage': 'Impor data CSV/Excel',
  'forecast:read': 'Lihat perkiraan & kalender',
  'forecast:manage': 'Hitung perkiraan & atur kalender',
  'ai:read': 'Lihat hasil cek asisten',
  'ai:approve_draft': 'Tinjau saran ringan & cek kondisi',
  'ai:approve_critical': 'Setujui atau tolak izin penting',
  'ai:governance': 'Atur batas asisten & hentikan sementara',
  'media:read': 'Lihat galeri media toko',
  'media:manage': 'Unggah & hapus berkas media',
  'audit:read': 'Lihat catatan aktivitas',
  'trash:manage': 'Pulihkan atau hapus permanen sampah'
}
