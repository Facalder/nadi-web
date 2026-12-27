'use client'

import Link from 'next/link'
import {
  CheckCircleIcon,
  HouseIcon,
  ListIcon,
  PackageIcon,
  StorefrontIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import { formatBadgeCount } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import { buildDashboardRoutes } from '@/shared/routes'
import { cn } from 'cn'

export function MobileBottomNav({
  pathname,
  roleSlug,
  permissions,
  pendingApprovalsCount
}: {
  pathname: string
  roleSlug: string | null
  permissions: readonly Permission[]
  pendingApprovalsCount: number
}) {
  const { setOpenMobile } = useSidebar()
  if (!roleSlug) return null
  const routes = buildDashboardRoutes(roleSlug)

  const items = [
    { label: 'Hari Ini', href: routes.DASHBOARD, icon: HouseIcon, show: true, badge: 0 },
    {
      label: 'Kasir',
      href: routes.POS,
      icon: StorefrontIcon,
      show: hasPermission(permissions, 'pos:transact'),
      badge: 0
    },
    {
      label: 'Keputusan',
      href: routes.APPROVALS,
      icon: CheckCircleIcon,
      show: hasPermission(permissions, 'ai:read'),
      badge: pendingApprovalsCount
    },
    {
      label: 'Stok',
      href: routes.PRODUCTS,
      icon: PackageIcon,
      show: hasPermission(permissions, 'products:read'),
      badge: 0
    }
  ].filter((item) => item.show)

  return (
    <nav
      aria-label="Navigasi cepat ponsel"
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-popover/95 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors',
              active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon weight="duotone" className="size-5" aria-hidden="true" />
            <span>{item.label}</span>
            {item.badge > 0 && (
              <Badge
                variant="default"
                className="type-numeric absolute top-0.5 right-1 h-4 min-w-4 px-1 text-[10px]"
              >
                {formatBadgeCount(item.badge)}
              </Badge>
            )}
          </Link>
        )
      })}
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpenMobile(true)}
        className="flex h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground"
      >
        <ListIcon weight="duotone" className="size-5" aria-hidden="true" />
        <span>Menu lain</span>
      </Button>
    </nav>
  )
}
