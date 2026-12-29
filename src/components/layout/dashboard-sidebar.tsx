'use client'

import { AdminSidebarBrand } from '@/components/layout/admin-sidebar-brand'
import { DashboardSidebarNav } from '@/components/layout/dashboard-sidebar-nav'
import { SidebarAccountMenu } from '@/components/layout/sidebar-account-menu'
import { WorkspaceSwitcher } from '@/components/layout/workspace-switcher'
import { Sidebar, SidebarRail } from '@/components/ui/sidebar'
import type { AuthMeDto } from '@/features/auth'
import type { Permission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'

export function DashboardSidebar({
  me,
  pathname,
  roleSlug,
  permissions,
  pendingApprovalsCount
}: {
  me: AuthMeDto | undefined
  pathname: string
  roleSlug: string | null
  permissions: readonly Permission[]
  pendingApprovalsCount: number
}) {
  const activeWorkspace = me?.activeWorkspace ?? null
  const isSuperAdmin = me?.user.role === 'super_admin'
  return (
    <Sidebar collapsible="icon">
      {isSuperAdmin ? (
        <AdminSidebarBrand />
      ) : (
        <WorkspaceSwitcher
          activeWorkspace={activeWorkspace}
          workspaces={me?.workspaces ?? []}
          canCreateWorkspace={Boolean(me?.user.emailVerified)}
        />
      )}
      <DashboardSidebarNav
        pathname={pathname}
        roleSlug={roleSlug}
        permissions={permissions}
        isSuperAdmin={isSuperAdmin}
        pendingApprovalsCount={pendingApprovalsCount}
      />
      {me && (
        <SidebarAccountMenu
          userName={me.user.name}
          userEmail={me.user.email}
          roleName={isSuperAdmin ? 'Admin platform' : (activeWorkspace?.roleName ?? null)}
          accountHref={isSuperAdmin ? ROUTES.ADMIN_ACCOUNT : null}
        />
      )}
      <SidebarRail />
    </Sidebar>
  )
}
