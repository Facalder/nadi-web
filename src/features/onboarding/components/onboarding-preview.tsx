import type { DataSetupMode } from '@/features/onboarding/types'
import type { ProductUnit } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import {
  PRODUCTS_CSV_TEMPLATE,
  STARTER_PRODUCT_TEMPLATES,
  type StarterProductTemplate
} from '@/shared/starter-templates'

export { PRODUCTS_CSV_TEMPLATE, STARTER_PRODUCT_TEMPLATES }

export const TIMEZONE_OPTIONS = [
  { value: 'Asia/Jakarta', short: 'WIB', city: 'Jakarta' },
  { value: 'Asia/Makassar', short: 'WITA', city: 'Makassar' },
  { value: 'Asia/Jayapura', short: 'WIT', city: 'Jayapura' }
] as const

export const QUICK_UNIT_OPTIONS: readonly ProductUnit[] = ['pcs', 'porsi', 'kg', 'liter']

export const DATA_SETUP_LABELS: Record<DataSetupMode, string> = {
  starter_pack: 'Pakai contoh menu siap jual (Direkomendasikan)',
  manual_quick: 'Tambah 1 sampai 5 menu sendiri',
  import_csv: 'Masukkan daftar menu dari Excel',
  skip: 'Lewati dulu, isi nanti dari dashboard'
}

export function formatStarterMeta(item: StarterProductTemplate): string {
  if (item.itemType === 'raw_material') {
    const costLabel =
      item.costPriceIdr > 0 ? `Modal ${formatIdr(item.costPriceIdr)}/${item.unit}` : 'Stok dapur'
    return `${costLabel} · Bukan menu kasir`
  }
  return `${item.category} · ${item.unit}`
}

export function formatStarterValue(item: StarterProductTemplate): string {
  if (item.itemType === 'raw_material') {
    return `${item.stockQty.toLocaleString('id-ID')} ${item.unit}`
  }
  return formatIdr(item.sellPriceIdr)
}

export function formatTimezoneLabel(value: string): string {
  const found = TIMEZONE_OPTIONS.find((item) => item.value === value) ?? TIMEZONE_OPTIONS[0]
  return `${found.short} (${found.city})`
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
