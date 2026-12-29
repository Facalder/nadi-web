import type { ComponentType } from 'react'
import {
  CalendarDotsIcon,
  CashRegisterIcon,
  ChartLineUpIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  HeartbeatIcon,
  ClipboardTextIcon,
  ClockCounterClockwiseIcon,
  CookingPotIcon,
  FileArrowUpIcon,
  FolderSimpleIcon,
  ForkKnifeIcon,
  GearSixIcon,
  ListChecksIcon,
  ListMagnifyingGlassIcon,
  PackageIcon,
  ReceiptIcon,
  SquaresFourIcon,
  TagIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon
} from '@phosphor-icons/react'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  buildDashboardPath,
  DASHBOARD_SUBPATHS,
  parseDashboardPath,
  resolveDashboardSubpath,
  resolveDefaultDashboardSubpath,
  ROUTES
} from '@/shared/routes'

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
  isAbsoluteHref?: boolean
  showPendingBadge?: boolean
  showUnseenAlerts?: boolean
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
        href: DASHBOARD_SUBPATHS.ROOT,
        label: 'Hari Ini',
        icon: SquaresFourIcon
      },
      {
        href: DASHBOARD_SUBPATHS.POS,
        label: 'Kasir',
        icon: CashRegisterIcon,
        anyPermissions: ['pos:transact', 'pos:shift']
      },
      {
        href: DASHBOARD_SUBPATHS.KITCHEN,
        label: 'Antrean Dapur',
        icon: CookingPotIcon,
        anyPermissions: ['pos:kitchen']
      },
      {
        href: DASHBOARD_SUBPATHS.APPROVALS,
        label: 'Perlu Keputusan',
        icon: CheckCircleIcon,
        anyPermissions: ['ai:read'],
        showPendingBadge: true
      },
      {
        href: DASHBOARD_SUBPATHS.CUSTOMERS,
        label: 'Pelanggan',
        icon: UsersIcon,
        anyPermissions: ['customers:read']
      }
    ]
  },
  {
    label: 'Menu & Stok',
    items: [
      {
        href: DASHBOARD_SUBPATHS.PRODUCTS,
        label: 'Menu Jual',
        icon: ForkKnifeIcon,
        anyPermissions: ['products:read']
      },
      {
        href: DASHBOARD_SUBPATHS.RAW_MATERIALS,
        label: 'Bahan Baku',
        icon: PackageIcon,
        anyPermissions: ['products:read']
      },
      {
        href: DASHBOARD_SUBPATHS.CATEGORIES,
        label: 'Kategori',
        icon: FolderSimpleIcon,
        anyPermissions: ['products:read']
      },
      {
        href: DASHBOARD_SUBPATHS.MENU_OPTIONS,
        label: 'Pilihan Menu',
        icon: ListChecksIcon,
        anyPermissions: ['products:read']
      },
      {
        href: DASHBOARD_SUBPATHS.SUPPLIERS,
        label: 'Pemasok',
        icon: TruckIcon,
        anyPermissions: ['suppliers:read']
      },
      {
        href: DASHBOARD_SUBPATHS.PURCHASE_ORDERS,
        label: 'Belanja Stok',
        icon: ClipboardTextIcon,
        anyPermissions: ['suppliers:read']
      },
      {
        href: DASHBOARD_SUBPATHS.PROMOS,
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
        href: DASHBOARD_SUBPATHS.FINANCE,
        label: 'Uang Masuk & Keluar',
        icon: WalletIcon,
        anyPermissions: ['cashflow:read']
      },
      {
        href: DASHBOARD_SUBPATHS.TRANSACTIONS,
        label: 'Transaksi',
        icon: ReceiptIcon,
        anyPermissions: ['pos:transact']
      },
      {
        href: DASHBOARD_SUBPATHS.SHIFTS,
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
        href: DASHBOARD_SUBPATHS.PLANNING,
        label: 'Perkiraan Ramai',
        icon: ChartLineUpIcon,
        anyPermissions: ['forecast:read']
      },
      {
        href: DASHBOARD_SUBPATHS.CALENDAR,
        label: 'Kalender Toko',
        icon: CalendarDotsIcon,
        anyPermissions: ['forecast:read']
      },
      {
        href: DASHBOARD_SUBPATHS.IMPORTS,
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
        href: DASHBOARD_SUBPATHS.APPROVAL_MESSAGES,
        label: 'Pesan Pelanggan',
        icon: ChatCircleTextIcon,
        anyPermissions: ['ai:read']
      },
      {
        href: DASHBOARD_SUBPATHS.SCREENING,
        label: 'Pemeriksaan Toko',
        icon: HeartbeatIcon,
        anyPermissions: ['ai:read']
      },
      {
        href: DASHBOARD_SUBPATHS.APPROVAL_HISTORY,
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
    {
      href: DASHBOARD_SUBPATHS.SETTINGS,
      label: 'Pengaturan',
      icon: GearSixIcon
    }
  ]
}

export function resolveNavItemHref(item: DashboardNavItem, roleSlug: string | null): string | null {
  if (item.isAbsoluteHref) return item.href
  if (!roleSlug) return null
  return buildDashboardPath(roleSlug, item.href)
}

export function canAccessPermissions(
  effectivePermissions: readonly Permission[] | undefined,
  required?: readonly Permission[]
): boolean {
  if (!required || required.length === 0) return true
  if (!effectivePermissions || effectivePermissions.length === 0) return false
  return required.some((perm) => hasPermission(effectivePermissions, perm))
}

export function canOpenDashboardPage(
  subpath: string,
  effectivePermissions: readonly Permission[] | undefined
): boolean {
  const item = DASHBOARD_NAV_GROUPS.flatMap((group) => group.items).find((i) => i.href === subpath)
  return canAccessPermissions(effectivePermissions, item?.anyPermissions)
}

export function resolveWorkspaceLanding(
  roleSlug: string,
  permissions: readonly Permission[],
  requested?: string | null
): string {
  const home = buildDashboardPath(roleSlug, resolveDefaultDashboardSubpath(permissions))
  if (!requested) return home
  const url = new URL(requested, 'https://nadi.invalid')
  if (url.pathname === ROUTES.DASHBOARD) {
    const target = resolveDashboardSubpath(url.searchParams.get('tujuan'))
    const [subpath] = target.split('?')
    const isUsable = target !== '' && canOpenDashboardPage(subpath, permissions)
    return isUsable ? buildDashboardPath(roleSlug) + target : home
  }
  const parsed = parseDashboardPath(url.pathname)
  const isUsable = parsed.roleSlug === roleSlug && canOpenDashboardPage(parsed.subpath, permissions)
  return isUsable ? `${url.pathname}${url.search}` : home
}
