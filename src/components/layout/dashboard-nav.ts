import type { ComponentType } from 'react'
import {
  CalendarDotsIcon,
  CashRegisterIcon,
  ChartLineUpIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  ClockCounterClockwiseIcon,
  CookingPotIcon,
  FileArrowUpIcon,
  GearSixIcon,
  LightbulbIcon,
  ListMagnifyingGlassIcon,
  PackageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  SquaresFourIcon,
  TagIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon
} from '@phosphor-icons/react'
import { hasPermission, type Permission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'

export type NavIcon = ComponentType<{
  weight?: 'duotone' | 'regular' | 'bold'
  className?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}>

export type DashboardNavItem = {
  href: string
  label: string
  icon: NavIcon
  anyPermissions?: readonly Permission[]
  requireSuperAdmin?: boolean
  showPendingBadge?: boolean
}

export type DashboardNavGroup = {
  label: string
  items: readonly DashboardNavItem[]
}

export const DASHBOARD_NAV_GROUPS: readonly DashboardNavGroup[] = [
  {
    label: 'Utama',
    items: [
      {
        href: ROUTES.DASHBOARD,
        label: 'Hari Ini',
        icon: SquaresFourIcon
      },
      {
        href: ROUTES.POS,
        label: 'Kasir',
        icon: CashRegisterIcon,
        anyPermissions: ['pos:transact', 'pos:shift']
      },
      {
        href: ROUTES.KITCHEN,
        label: 'Antrean Dapur',
        icon: CookingPotIcon,
        anyPermissions: ['pos:kitchen']
      },
      {
        href: ROUTES.APPROVALS,
        label: 'Perlu Izin',
        icon: CheckCircleIcon,
        anyPermissions: ['ai:read'],
        showPendingBadge: true
      },
      {
        href: ROUTES.CUSTOMERS,
        label: 'Pelanggan',
        icon: UsersIcon,
        anyPermissions: ['customers:read']
      }
    ]
  },
  {
    label: 'Barang',
    items: [
      {
        href: ROUTES.PRODUCTS,
        label: 'Barang & Stok',
        icon: PackageIcon,
        anyPermissions: ['products:read']
      },
      {
        href: ROUTES.SUPPLIERS,
        label: 'Pemasok',
        icon: TruckIcon,
        anyPermissions: ['suppliers:read']
      },
      {
        href: ROUTES.PURCHASE_ORDERS,
        label: 'Pesanan Stok (PO)',
        icon: ClipboardTextIcon,
        anyPermissions: ['suppliers:read']
      },
      {
        href: ROUTES.PROMOS,
        label: 'Promo',
        icon: TagIcon,
        anyPermissions: ['promos:read']
      }
    ]
  },
  {
    label: 'Uang',
    items: [
      {
        href: ROUTES.FINANCE,
        label: 'Uang Masuk & Keluar',
        icon: WalletIcon,
        anyPermissions: ['cashflow:read']
      },
      {
        href: ROUTES.TRANSACTIONS,
        label: 'Transaksi',
        icon: ReceiptIcon,
        anyPermissions: ['pos:transact']
      },
      {
        href: ROUTES.SHIFTS,
        label: 'Riwayat Shift',
        icon: ClockCounterClockwiseIcon,
        anyPermissions: ['pos:shift']
      }
    ]
  },
  {
    label: 'Perkiraan & Impor',
    items: [
      {
        href: ROUTES.PLANNING,
        label: 'Perkiraan Ramai',
        icon: ChartLineUpIcon,
        anyPermissions: ['forecast:read']
      },
      {
        href: ROUTES.CALENDAR,
        label: 'Kalender Toko',
        icon: CalendarDotsIcon,
        anyPermissions: ['forecast:read']
      },
      {
        href: ROUTES.IMPORTS,
        label: 'Impor Data',
        icon: FileArrowUpIcon,
        anyPermissions: ['imports:manage']
      }
    ]
  },
  {
    label: 'Asisten',
    items: [
      {
        href: ROUTES.APPROVAL_SUGGESTIONS,
        label: 'Saran Ringan',
        icon: LightbulbIcon,
        anyPermissions: ['ai:read']
      },
      {
        href: ROUTES.APPROVAL_MESSAGES,
        label: 'Pesan Pelanggan',
        icon: ChatCircleTextIcon,
        anyPermissions: ['ai:read']
      },
      {
        href: ROUTES.APPROVAL_HISTORY,
        label: 'Riwayat Cek',
        icon: ListMagnifyingGlassIcon,
        anyPermissions: ['ai:read']
      }
    ]
  }
]

export const PINNED_NAV_GROUP: DashboardNavGroup = {
  label: 'Pengaturan',
  items: [
    { href: ROUTES.SETTINGS, label: 'Pengaturan', icon: GearSixIcon },
    {
      href: ROUTES.ADMIN,
      label: 'Panel Platform',
      icon: ShieldCheckIcon,
      requireSuperAdmin: true
    }
  ]
}

export function canAccessPermissions(
  effectivePermissions: readonly Permission[] | undefined,
  required?: readonly Permission[]
): boolean {
  if (!required || required.length === 0) return true
  if (!effectivePermissions || effectivePermissions.length === 0) return false
  return required.some((perm) => hasPermission(effectivePermissions, perm))
}
