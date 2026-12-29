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
