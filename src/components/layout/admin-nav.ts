import {
  EnvelopeSimpleIcon,
  HeartbeatIcon,
  ListMagnifyingGlassIcon,
  ShieldCheckIcon,
  SirenIcon,
  SlidersHorizontalIcon,
  StorefrontIcon,
  UserCircleIcon,
  UsersIcon
} from '@phosphor-icons/react'
import type { DashboardNavGroup } from '@/components/layout/dashboard-nav'
import { ROUTES } from '@/shared/routes'

export const ADMIN_NAV_GROUPS: readonly DashboardNavGroup[] = [
  {
    label: 'Pengawasan',
    items: [
      {
        href: ROUTES.ADMIN,
        label: 'Panel Platform',
        icon: ShieldCheckIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      },
      {
        href: ROUTES.ADMIN_MONITORING,
        label: 'Pemantauan',
        icon: SirenIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true,
        showUnseenAlerts: true
      },
      {
        href: ROUTES.ADMIN_WORKSPACES,
        label: 'Daftar Toko',
        icon: StorefrontIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      },
      {
        href: ROUTES.ADMIN_USERS,
        label: 'Pengguna',
        icon: UsersIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      },
      {
        href: ROUTES.ADMIN_AUDIT,
        label: 'Catatan Aktivitas',
        icon: ListMagnifyingGlassIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      }
    ]
  },
  {
    label: 'Layanan',
    items: [
      {
        href: ROUTES.ADMIN_SYSTEM,
        label: 'Kesehatan Sistem',
        icon: HeartbeatIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      },
      {
        href: ROUTES.ADMIN_CONTROLS,
        label: 'Kontrol Platform',
        icon: SlidersHorizontalIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      },
      {
        href: ROUTES.ADMIN_BROADCASTS,
        label: 'Email Pemilik',
        icon: EnvelopeSimpleIcon,
        requireSuperAdmin: true,
        isAbsoluteHref: true
      }
    ]
  }
]

export const ADMIN_PINNED_NAV_GROUP: DashboardNavGroup = {
  label: 'Akun',
  items: [
    {
      href: ROUTES.ADMIN_ACCOUNT,
      label: 'Akun Admin',
      icon: UserCircleIcon,
      requireSuperAdmin: true,
      isAbsoluteHref: true
    }
  ]
}
