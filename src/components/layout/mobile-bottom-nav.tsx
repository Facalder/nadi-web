'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  CheckCircleIcon,
  CookingPotIcon,
  HeartbeatIcon,
  HouseIcon,
  ListIcon,
  PackageIcon,
  ShieldCheckIcon,
  SirenIcon,
  StorefrontIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import { useAdminAlertPulse } from '@/lib/admin-alert-pulse'
import { formatBadgeCount } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import { buildDashboardRoutes, ROUTES } from '@/shared/routes'
import { cn } from 'cn'

type NavTabItem = {
  label: string
  href: string
  icon: typeof HouseIcon
  badge: number
}

function BottomNavTab({ item, active }: { item: NavTabItem; active: boolean }) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      prefetch
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-xs leading-none font-medium transition-colors duration-150 active:scale-[0.97]',
        active ? 'font-semibold text-icon-primary' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      <span className="relative flex items-center justify-center">
        <Icon weight="duotone" className="size-5" aria-hidden="true" />
        {item.badge > 0 && (
          <Badge
            variant="accent"
            className="type-numeric absolute -top-1.5 -right-2.5 h-4.5 min-w-4.5 px-1 text-xs leading-none ring-2 ring-popover"
          >
            {formatBadgeCount(item.badge)}
          </Badge>
        )}
      </span>
      <span className="max-w-full truncate whitespace-nowrap">{item.label}</span>
    </Link>
  )
}

function BottomNavBar({ children }: { children: ReactNode }) {
  const { setOpenMobile } = useSidebar()
  return (
    <nav
      data-slot="mobile-bottom-nav"
      aria-label="Navigasi cepat ponsel"
      className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col items-center gap-0.5 border-t border-border bg-popover/95 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
    >
      {children}
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpenMobile(true)}
        className="flex h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-xs leading-none font-medium text-muted-foreground hover:text-foreground"
      >
        <ListIcon weight="duotone" className="size-5" aria-hidden="true" />
        <span className="max-w-full truncate whitespace-nowrap">Lainnya</span>
      </Button>
    </nav>
  )
}

function AdminBottomNav({ pathname }: { pathname: string }) {
  const unseenCount = useAdminAlertPulse()?.unseenCount ?? 0
  const items: NavTabItem[] = [
    { label: 'Panel', href: ROUTES.ADMIN, icon: ShieldCheckIcon, badge: 0 },
    { label: 'Pantau', href: ROUTES.ADMIN_MONITORING, icon: SirenIcon, badge: unseenCount },
    { label: 'Toko', href: ROUTES.ADMIN_WORKSPACES, icon: StorefrontIcon, badge: 0 },
    { label: 'Sistem', href: ROUTES.ADMIN_SYSTEM, icon: HeartbeatIcon, badge: 0 }
  ]
  return (
    <BottomNavBar>
      {items.map((item) => (
        <BottomNavTab key={item.href} item={item} active={pathname === item.href} />
      ))}
    </BottomNavBar>
  )
}

export function MobileBottomNav({
  pathname,
  roleSlug,
  isSuperAdmin,
  permissions,
  pendingApprovalsCount
}: {
  pathname: string
  roleSlug: string | null
  isSuperAdmin: boolean
  permissions: readonly Permission[]
  pendingApprovalsCount: number
}) {
  if (isSuperAdmin) return <AdminBottomNav pathname={pathname} />
  if (!roleSlug) return null
  const routes = buildDashboardRoutes(roleSlug)

  const canPos = hasPermission(permissions, 'pos:transact')
  const canKitchen = hasPermission(permissions, 'pos:kitchen')
  const centerItem = canPos
    ? { label: 'Kasir', href: routes.POS, icon: StorefrontIcon }
    : canKitchen
      ? { label: 'Dapur', href: routes.KITCHEN, icon: CookingPotIcon }
      : null

  const leftItems: NavTabItem[] = [
    { label: 'Hari Ini', href: routes.DASHBOARD, icon: HouseIcon, badge: 0 },
    ...(hasPermission(permissions, 'ai:read')
      ? [
          {
            label: 'Keputusan',
            href: routes.APPROVALS,
            icon: CheckCircleIcon,
            badge: pendingApprovalsCount
          }
        ]
      : [])
  ]

  const rightItems: NavTabItem[] = hasPermission(permissions, 'products:read')
    ? [{ label: 'Stok', href: routes.PRODUCTS, icon: PackageIcon, badge: 0 }]
    : []

  const CenterIcon = centerItem?.icon

  return (
    <BottomNavBar>
      {leftItems.map((item) => (
        <BottomNavTab key={item.href} item={item} active={pathname === item.href} />
      ))}
      {centerItem && CenterIcon && (
        <div className="flex items-center justify-center">
          <Link
            href={centerItem.href}
            prefetch
            aria-label={centerItem.label}
            aria-current={pathname === centerItem.href ? 'page' : undefined}
            className="flex size-13 -translate-y-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-float)] ring-4 ring-popover transition-transform duration-150 hover:bg-primary/90 active:scale-95 active:duration-75"
          >
            <CenterIcon weight="duotone" className="size-6" aria-hidden="true" />
          </Link>
        </div>
      )}
      {rightItems.map((item) => (
        <BottomNavTab key={item.href} item={item} active={pathname === item.href} />
      ))}
    </BottomNavBar>
  )
}
