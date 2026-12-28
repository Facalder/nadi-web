import type { Permission } from './permissions'

export const STORE_OPERATIONS = [
  'shift_open',
  'shift_close',
  'po_issue',
  'po_receive',
  'po_cancel',
  'po_delete',
  'category_create',
  'category_rename',
  'category_delete',
  'option_group_create',
  'option_group_delete'
] as const
export type StoreOperation = (typeof STORE_OPERATIONS)[number]

export const STORE_OPERATION_PERMISSIONS: Record<StoreOperation, Permission> = {
  shift_open: 'pos:shift',
  shift_close: 'pos:shift',
  po_issue: 'suppliers:manage',
  po_receive: 'suppliers:manage',
  po_cancel: 'suppliers:manage',
  po_delete: 'suppliers:manage',
  category_create: 'products:manage',
  category_rename: 'products:manage',
  category_delete: 'products:manage',
  option_group_create: 'products:manage',
  option_group_delete: 'products:manage'
}

export const STORE_OPERATION_LABELS: Record<StoreOperation, string> = {
  shift_open: 'Buka shift kasir',
  shift_close: 'Tutup shift kasir',
  po_issue: 'Kirim belanja stok',
  po_receive: 'Terima belanja stok',
  po_cancel: 'Batalkan belanja stok',
  po_delete: 'Hapus belanja stok',
  category_create: 'Buat kategori',
  category_rename: 'Ganti nama kategori',
  category_delete: 'Hapus kategori',
  option_group_create: 'Buat grup opsi menu',
  option_group_delete: 'Hapus grup opsi menu'
}
