import type { DataSetupMode } from '@/features/onboarding/types'
import type { BusinessType, ProductUnit } from '@/shared/enums'
import {
  PRODUCTS_CSV_TEMPLATE,
  STARTER_PRODUCT_TEMPLATES,
  type StarterProductTemplate
} from '@/shared/starter-templates'

export { PRODUCTS_CSV_TEMPLATE, STARTER_PRODUCT_TEMPLATES }

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  coffee_shop: 'Kedai kopi',
  fashion: 'Busana & ritel pakaian',
  catering: 'Katering',
  retail: 'Toko ritel',
  culinary: 'Kuliner & restoran'
}

export const TIMEZONE_OPTIONS = [
  { value: 'Asia/Jakarta', short: 'WIB', city: 'Jakarta' },
  { value: 'Asia/Makassar', short: 'WITA', city: 'Makassar' },
  { value: 'Asia/Jayapura', short: 'WIT', city: 'Jayapura' }
] as const

export const QUICK_UNIT_OPTIONS: readonly ProductUnit[] = ['pcs', 'porsi', 'kg', 'liter']

export const DATA_SETUP_LABELS: Record<DataSetupMode, string> = {
  starter_pack: 'Pakai contoh menu siap jual (Direkomendasikan)',
  manual_quick: 'Tambah 1 sampai 5 barang sendiri',
  import_csv: 'Masukkan daftar barang dari Excel',
  skip: 'Lewati dulu, isi nanti dari dashboard'
}

export function formatStarterMeta(item: StarterProductTemplate): string {
  const kind = item.itemType === 'raw_material' ? 'Bahan baku' : 'Produk jadi'
  return `${kind} · ${item.unit}`
}

export function formatStarterValue(item: StarterProductTemplate): string {
  if (item.sellPriceIdr > 0) {
    return formatRupiah(item.sellPriceIdr)
  }
  return `Stok ${item.stockQty}`
}

export function formatTimezoneLabel(value: string): string {
  const found = TIMEZONE_OPTIONS.find((item) => item.value === value) ?? TIMEZONE_OPTIONS[0]
  return `${found.short} (${found.city})`
}

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat('id-ID').format(amount)}`
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
