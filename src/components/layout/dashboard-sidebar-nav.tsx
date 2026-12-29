'use client'

import Link, { useLinkStatus } from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { ADMIN_NAV_GROUPS, ADMIN_PINNED_NAV_GROUP } from '@/components/layout/admin-nav'
import {
  canAccessPermissions,
  DASHBOARD_NAV_GROUPS,
  PINNED_NAV_GROUP,
  resolveNavItemHref,
  type DashboardNavGroup
} from '@/components/layout/dashboard-nav'
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from '@/components/ui/sidebar'
import { Spinner } from '@/components/ui/spinner'
import { useAdminAlertPulse } from '@/lib/admin-alert-pulse'
import { prefetchRouteData } from '@/lib/route-prefetch'
import { formatBadgeCount } from '@/shared/format'
import type { Permission } from '@/shared/permissions'

type SidebarNavProps = {
  pathname: string
  roleSlug: string | null
  permissions: readonly Permission[]
  isSuperAdmin: boolean
  pendingApprovalsCount: number
}

function NavPendingIndicator() {
  const { pending } = useLinkStatus()
  if (!pending) return null
  return (
    <Spinner
      aria-label="Membuka halaman"
      className="loading-appear ml-auto [animation-delay:100ms]"
    />
  )
}

function SidebarNavGroup({
  group,
  pathname,
  roleSlug,
  permissions,
  isSuperAdmin,
  pendingApprovalsCount,
  unseenAlertsCount
}: SidebarNavProps & { group: DashboardNavGroup; unseenAlertsCount: number }) {
  const { setOpenMobile } = useSidebar()
  const queryClient = useQueryClient()
  const hoverTimerRef = useRef<number | null>(null)
  const triggerPrefetch = (href: string) => prefetchRouteData(queryClient, href, permissions)
  const schedulePrefetch = (href: string) => {
    if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = window.setTimeout(() => triggerPrefetch(href), 80)
  }
  const cancelPrefetch = () => {
    if (hoverTimerRef.current === null) return
    window.clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = null
  }
  useEffect(() => cancelPrefetch, [])
  const items = group.items
    .filter(
      (item) =>
        (!item.requireSuperAdmin || isSuperAdmin) &&
        canAccessPermissions(permissions, item.anyPermissions)
    )
    .map((item) => ({ item, resolvedHref: resolveNavItemHref(item, roleSlug) }))
    .filter((entry): entry is { item: DashboardNavGroup['items'][number]; resolvedHref: string } =>
      Boolean(entry.resolvedHref)
    )
  if (items.length === 0) return null

  return (
    <SidebarGroup>
      {group !== PINNED_NAV_GROUP && group !== ADMIN_PINNED_NAV_GROUP && (
        <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
      )}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map(({ item, resolvedHref }) => {
            const Icon = item.icon
            const active = pathname === resolvedHref
            const badgeCount = item.showPendingBadge
              ? pendingApprovalsCount
              : item.showUnseenAlerts
                ? unseenAlertsCount
                : 0
            return (
              <SidebarMenuItem key={resolvedHref}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={item.label}
                  className="h-9 text-sm"
                  render={
                    <Link
                      href={resolvedHref}
                      prefetch
                      aria-current={active ? 'page' : undefined}
                      onMouseEnter={() => schedulePrefetch(resolvedHref)}
                      onMouseLeave={cancelPrefetch}
                      onFocus={() => triggerPrefetch(resolvedHref)}
                      onTouchStart={() => triggerPrefetch(resolvedHref)}
                      onClick={() => setOpenMobile(false)}
                    />
                  }
                >
                  <Icon weight="duotone" aria-hidden="true" />
                  <span>{item.label}</span>
                  <NavPendingIndicator />
                </SidebarMenuButton>
                {badgeCount > 0 && (
                  <SidebarMenuBadge variant="accent" className="type-numeric">
                    {formatBadgeCount(badgeCount)}
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

export function DashboardSidebarNav(props: SidebarNavProps) {
  const contentRef = useRef<HTMLDivElement | null>(null)
  const hasPermissions = props.permissions.length > 0
  const unseenAlertsCount = useAdminAlertPulse()?.unseenCount ?? 0
  const groups = props.isSuperAdmin ? ADMIN_NAV_GROUPS : props.roleSlug ? DASHBOARD_NAV_GROUPS : []
  const pinnedGroup = props.isSuperAdmin ? ADMIN_PINNED_NAV_GROUP : PINNED_NAV_GROUP

  useEffect(() => {
    contentRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  }, [props.pathname, hasPermissions, props.isSuperAdmin])

  return (
    <>
      <SidebarContent ref={contentRef} role="navigation" aria-label="Menu utama">
        {groups.map((group) => (
          <SidebarNavGroup
            key={group.label}
            group={group}
            unseenAlertsCount={unseenAlertsCount}
            {...props}
          />
        ))}
      </SidebarContent>
      <nav aria-label="Menu pengaturan" className="shrink-0 border-t border-sidebar-border">
        <SidebarNavGroup group={pinnedGroup} unseenAlertsCount={unseenAlertsCount} {...props} />
      </nav>
    </>
  )
}
