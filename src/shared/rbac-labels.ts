import type { Permission } from './permissions'

export type PermissionGroupDef = {
  id: string
  label: string
  permissions: readonly Permission[]
}

export const PERMISSION_GROUPS: readonly PermissionGroupDef[] = [
  {
    id: 'pos',
    label: 'Kasir & Dapur',
    permissions: ['pos:shift', 'pos:transact', 'pos:void', 'pos:kitchen']
  },
  {
    id: 'catalog',
    label: 'Menu, Pemasok & Promo',
    permissions: [
      'products:read',
      'products:manage',
      'stock:operate',
      'suppliers:read',
      'suppliers:manage',
      'promos:read',
      'promos:manage'
    ]
  },
  {
    id: 'finance',
    label: 'Pelanggan & Keuangan',
    permissions: ['customers:read', 'customers:manage', 'cashflow:read', 'cashflow:manage']
  },
  {
    id: 'planning',
    label: 'Perkiraan & Impor',
    permissions: ['forecast:read', 'forecast:manage', 'imports:manage']
  },
  {
    id: 'ai',
    label: 'Asisten & Persetujuan',
    permissions: ['ai:read', 'ai:approve_draft', 'ai:approve_critical', 'ai:governance']
  },
  {
    id: 'admin',
    label: 'Toko, Tim & Keamanan',
    permissions: [
      'workspace:read',
      'workspace:manage',
      'roles:read',
      'roles:manage',
      'members:read',
      'members:manage',
      'media:read',
      'media:manage',
      'audit:read',
      'trash:manage'
    ]
  }
]

const AUDIT_ACTION_LABELS: Record<string, string> = {
  active_workspace_switched: 'Pindah toko aktif',
  first_password_changed: 'Ganti kata sandi sementara',
  password_reset_completed: 'Atur ulang kata sandi selesai',
  workspace_created: 'Buat toko baru',
  workspace_updated: 'Ubah profil toko',
  workspace_soft_deleted: 'Hapus toko ke tempat sampah',
  workspace_role_created: 'Buat jabatan baru',
  workspace_role_updated: 'Ubah jabatan & izin',
  workspace_role_soft_deleted: 'Hapus jabatan ke tempat sampah',
  member_provisioned: 'Tambah akun karyawan baru',
  member_updated: 'Ubah data atau izin karyawan',
  member_password_reset: 'Atur ulang kata sandi karyawan',
  member_soft_deleted: 'Hapus karyawan ke tempat sampah',
  ai_policy_updated: 'Ubah aturan & batas asisten',
  kill_switch_activated: 'Hentikan asisten sementara',
  kill_switch_deactivated: 'Aktifkan kembali asisten',
  pos_shift_opened: 'Buka shift kasir',
  pos_shift_closed: 'Tutup shift kasir',
  pos_transaction_voided: 'Batalkan transaksi kasir',
  'ai_proposal.promoted': 'Ajukan saran ke persetujuan',
  'ai_proposal.dismissed': 'Abaikan saran ringan',
  'ai_proposal.rejected': 'Tolak saran asisten',
  'ai_proposal.approved_executed': 'Setujui & jalankan saran asisten',
  'ai_proposal.modified_approved': 'Ubah, setujui & jalankan saran asisten',
  'ai_proposal.expired': 'Saran kedaluwarsa',
  'ai_proposal.stale_conflict': 'Saran batal karena data berubah',
  'platform.workspace_suspended': 'Toko dinonaktifkan administrator',
  'platform.workspace_reactivated': 'Toko diaktifkan kembali administrator'
}

export function formatAuditAction(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action.replaceAll(/[._]/g, ' ')
}
