import type { Permission } from './permissions'

export const ACCESS_OPERATIONS = [
  'member_update',
  'member_deactivate',
  'member_activate',
  'member_remove',
  'role_update',
  'role_delete',
  'transaction_void'
] as const
export type AccessOperation = (typeof ACCESS_OPERATIONS)[number]

export const ACCESS_OPERATION_PERMISSIONS: Record<AccessOperation, Permission> = {
  member_update: 'members:manage',
  member_deactivate: 'members:manage',
  member_activate: 'members:manage',
  member_remove: 'members:manage',
  role_update: 'roles:manage',
  role_delete: 'roles:manage',
  transaction_void: 'pos:void'
}

export const ACCESS_OPERATION_LABELS: Record<AccessOperation, string> = {
  member_update: 'Ubah data karyawan',
  member_deactivate: 'Nonaktifkan karyawan',
  member_activate: 'Aktifkan karyawan',
  member_remove: 'Keluarkan karyawan',
  role_update: 'Ubah jabatan',
  role_delete: 'Hapus jabatan',
  transaction_void: 'Batalkan transaksi'
}
