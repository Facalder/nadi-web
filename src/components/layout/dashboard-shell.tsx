'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { DashboardHeader } from '@/components/layout/dashboard-header'
import { DashboardSidebarNav } from '@/components/layout/dashboard-sidebar-nav'
import { SidebarAccountMenu } from '@/components/layout/sidebar-account-menu'
import { useHeaderStatus } from '@/components/layout/use-header-status'
import { WorkspaceSwitcher } from '@/components/layout/workspace-switcher'
import { Sidebar, SidebarInset, SidebarProvider, SidebarRail } from '@/components/ui/sidebar'
import { useAuthMeQuery } from '@/features/auth'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

export function DashboardShell({
  defaultOpen = true,
  children
}: {
  defaultOpen?: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const meQuery = useAuthMeQuery(true)
  const me = meQuery.data
  const activeWorkspace = me?.activeWorkspace ?? null
  const permissions = activeWorkspace?.effectivePermissions ?? []
  const status = useHeaderStatus(activeWorkspace?.workspaceId, permissions)

  const isFullWorkspace = pathname.startsWith(ROUTES.POS) || pathname.startsWith(ROUTES.KITCHEN)

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar collapsible="icon">
        <WorkspaceSwitcher
          activeWorkspace={activeWorkspace}
          workspaces={me?.workspaces ?? []}
          canCreateWorkspace={Boolean(me?.user.emailVerified)}
        />
        <DashboardSidebarNav
          pathname={pathname}
          permissions={permissions}
          isSuperAdmin={me?.user.role === 'super_admin'}
          pendingApprovalsCount={status.pendingApprovalsCount}
        />
        {me && (
          <SidebarAccountMenu
            userName={me.user.name}
            userEmail={me.user.email}
            roleName={activeWorkspace?.roleName ?? null}
          />
        )}
        <SidebarRail />
      </Sidebar>

      <SidebarInset
        className={cn(
          'min-w-0 overflow-x-clip',
          isFullWorkspace && 'h-dvh min-h-0 overflow-hidden'
        )}
      >
        <DashboardHeader pathname={pathname} status={status} />
        {isFullWorkspace ? (
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{children}</div>
        ) : (
          <div className="w-full min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}
