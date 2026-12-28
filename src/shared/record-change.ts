import type { Permission } from './permissions'

export const RECORD_CHANGE_ENTITIES = [
  'promo',
  'supplier',
  'customer',
  'cashflow',
  'calendar'
] as const
export type RecordChangeEntity = (typeof RECORD_CHANGE_ENTITIES)[number]

export const RECORD_CHANGE_LABELS: Record<RecordChangeEntity, string> = {
  promo: 'promo',
  supplier: 'pemasok',
  customer: 'pelanggan',
  cashflow: 'catatan kas',
  calendar: 'agenda'
}

export const RECORD_CHANGE_PERMISSIONS: Record<RecordChangeEntity, Permission> = {
  promo: 'promos:manage',
  supplier: 'suppliers:manage',
  customer: 'customers:manage',
  cashflow: 'cashflow:manage',
  calendar: 'forecast:manage'
}

export const RECORD_CHANGE_FIELDS: Record<RecordChangeEntity, readonly string[]> = {
  promo: ['name', 'discountValue', 'isActive', 'endDate'],
  supplier: ['name', 'contactName', 'leadTimeDays', 'notes', 'address'],
  customer: ['name', 'segmentTag'],
  cashflow: [],
  calendar: ['name', 'eventDate', 'eventCategory', 'notes']
}

export const RECORD_CHANGE_FIELD_LABELS: Record<string, string> = {
  name: 'Nama baru',
  discountValue: 'Diskon (%)',
  isActive: 'Aktif',
  endDate: 'Berlaku sampai',
  contactName: 'Nama kontak',
  leadTimeDays: 'Lama kirim (hari)',
  notes: 'Catatan',
  address: 'Alamat',
  segmentTag: 'Segmen',
  eventDate: 'Tanggal',
  eventCategory: 'Kategori'
}
