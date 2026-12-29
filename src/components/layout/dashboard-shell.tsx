'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useMemo, type ReactNode } from 'react'
import { ApprovalsSheet } from '@/components/layout/approvals-panel'
import { DashboardDockedPanel } from '@/components/layout/dashboard-docked-panel'
import { DashboardHeader } from '@/components/layout/dashboard-header'
import { DashboardRouteProvider } from '@/components/layout/dashboard-route-context'
import { DashboardSidebar } from '@/components/layout/dashboard-sidebar'
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav'
import { OfflineBanner } from '@/components/layout/offline-banner'
import { OperationalShell } from '@/components/layout/operational-shell'
import { PlatformStatusBanners } from '@/components/layout/platform-runtime-banner'
import { QuickActionPanelProvider } from '@/components/layout/quick-action-panel-provider'
import { QuickCommandPalette } from '@/components/layout/quick-command-palette'
import { RevenueSheet } from '@/components/layout/revenue-panel'
import {
  useChatDockState,
  useChatShortcut,
  useIsWideDesktop
} from '@/components/layout/use-chat-dock'
import { useHeaderStatus, type HeaderStatus } from '@/components/layout/use-header-status'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AdminAlertSheet } from '@/features/admin'
import { useAuthMeQuery, type AuthMeDto } from '@/features/auth'
import { ChatSheet } from '@/features/chat'
import { KitchenOrderAlertBanner } from '@/features/kitchen'
import { NotificationSheet } from '@/features/notifications'
import { useAppPulse } from '@/hooks/use-app-pulse'
import type { Permission } from '@/shared/permissions'
import { computePermissionsFingerprint } from '@/shared/pulse-schemas'
import { isOperationalSubpath, parseDashboardPath, resolveWorkspaceRoleSlug } from '@/shared/routes'

function DashboardOverlays({
  me,
  roleSlug,
  permissions,
  status,
  isWideDesktop,
  dock,
  toggleChat
}: {
  me: AuthMeDto | undefined
  roleSlug: string | null
  permissions: readonly Permission[]
  status: HeaderStatus
  isWideDesktop: boolean
  dock: ReturnType<typeof useChatDockState>
  toggleChat: () => void
}) {
  const activeWorkspace = me?.activeWorkspace ?? null
  const isSuperAdmin = me?.user.role === 'super_admin'
  if (!activeWorkspace && !isSuperAdmin) return null

  return (
    <>
      {isSuperAdmin && (!isWideDesktop || !dock.chatPinned) && (
        <AdminAlertSheet
          open={dock.notificationsOpen}
          onOpenChange={(next) => dock.openPanel(next ? 'notifications' : null)}
          pinned={isWideDesktop ? dock.chatPinned : undefined}
          onTogglePin={isWideDesktop ? dock.togglePin : undefined}
        />
      )}
      {activeWorkspace && (!isWideDesktop || !dock.chatPinned) && (
        <>
          <ChatSheet
            key={activeWorkspace.workspaceId}
            workspaceId={activeWorkspace.workspaceId}
            open={dock.chatOpen}
            onOpenChange={(next) => dock.openPanel(next ? 'chat' : null)}
            userName={me?.user.name ?? 'Pemilik'}
            permissions={permissions}
            pinned={isWideDesktop ? dock.chatPinned : undefined}
            onTogglePin={isWideDesktop ? dock.togglePin : undefined}
          />
          <NotificationSheet
            key={`notif-${activeWorkspace.workspaceId}`}
            workspaceId={activeWorkspace.workspaceId}
            open={dock.notificationsOpen}
            onOpenChange={(next) => dock.openPanel(next ? 'notifications' : null)}
            pinned={isWideDesktop ? dock.chatPinned : undefined}
            onTogglePin={isWideDesktop ? dock.togglePin : undefined}
          />
          {status.canReadRevenue && (
            <RevenueSheet
              key={`rev-${activeWorkspace.workspaceId}`}
              status={status}
              open={dock.revenueOpen}
              onOpenChange={(next) => dock.openPanel(next ? 'revenue' : null)}
              pinned={isWideDesktop ? dock.chatPinned : undefined}
              onTogglePin={isWideDesktop ? dock.togglePin : undefined}
            />
          )}
          {status.canReadAi && (
            <ApprovalsSheet
              key={`approvals-${activeWorkspace.workspaceId}`}
              open={dock.approvalsOpen}
              onOpenChange={(next) => dock.openPanel(next ? 'approvals' : null)}
              pinned={isWideDesktop ? dock.chatPinned : undefined}
              onTogglePin={isWideDesktop ? dock.togglePin : undefined}
            />
          )}
        </>
      )}
      <QuickCommandPalette
        workspaceId={activeWorkspace?.workspaceId}
        roleSlug={roleSlug}
        permissions={permissions}
        isSuperAdmin={isSuperAdmin}
        hasOpenShift={status.hasOpenShift}
        pendingApprovalsCount={status.pendingApprovalsCount}
        onToggleChat={activeWorkspace ? toggleChat : undefined}
        onTriggerScan={activeWorkspace && status.canScanAi ? status.triggerScan : undefined}
      />
    </>
  )
}

function buildAuthSnapshot(me: AuthMeDto | undefined) {
  if (!me) return null
  const activeWorkspace = me.activeWorkspace ?? null
  return {
    userId: me.user.id,
    workspaceId: activeWorkspace?.workspaceId ?? null,
    workspaceStatus: activeWorkspace?.workspaceStatus ?? null,
    roleId: activeWorkspace?.roleId ?? null,
    permissionsFingerprint: activeWorkspace
      ? computePermissionsFingerprint(activeWorkspace.effectivePermissions)
      : '0:811c9dc5'
  }
}

function useDashboardPulse(me: AuthMeDto | undefined, pathname: string) {
  const permissions = useMemo(
    () => me?.activeWorkspace?.effectivePermissions ?? [],
    [me?.activeWorkspace?.effectivePermissions]
  )
  const authSnapshot = useMemo(() => buildAuthSnapshot(me), [me])
  useAppPulse({
    enabled: Boolean(me),
    workspaceId: me?.activeWorkspace?.workspaceId,
    pathname,
    permissions,
    authSnapshot
  })
  return permissions
}

function resolveDockedPanel(
  dock: ReturnType<typeof useChatDockState>,
  isWideDesktop: boolean,
  hasWorkspace: boolean,
  isSuperAdmin: boolean
) {
  if (!dock.activePanel || !isWideDesktop || !dock.chatPinned) return null
  if (hasWorkspace || (isSuperAdmin && dock.activePanel === 'notifications'))
    return dock.activePanel
  return null
}

function useDockToggles(dock: ReturnType<typeof useChatDockState>) {
  const { togglePanel } = dock
  return {
    toggleChat: useCallback(() => togglePanel('chat'), [togglePanel]),
    toggleNotifications: useCallback(() => togglePanel('notifications'), [togglePanel]),
    toggleRevenue: useCallback(() => togglePanel('revenue'), [togglePanel]),
    toggleApprovals: useCallback(() => togglePanel('approvals'), [togglePanel])
  }
}

export function DashboardShell({
  defaultOpen = true,
  children
}: {
  defaultOpen?: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const me = useAuthMeQuery(true).data
  const activeWorkspace = me?.activeWorkspace ?? null
  const isSuperAdmin = me?.user.role === 'super_admin'
  const roleSlug = resolveWorkspaceRoleSlug(activeWorkspace)
  const permissions = useDashboardPulse(me, pathname)
  const { subpath } = parseDashboardPath(pathname)
  const isOperational = isOperationalSubpath(subpath)
  const status = useHeaderStatus(
    isOperational ? undefined : activeWorkspace?.workspaceId,
    roleSlug,
    permissions
  )
  const isWideDesktop = useIsWideDesktop()
  const dock = useChatDockState(isWideDesktop)
  const { toggleChat, toggleNotifications, toggleRevenue, toggleApprovals } = useDockToggles(dock)
  useChatShortcut(!isOperational && Boolean(activeWorkspace), toggleChat)

  if (isOperational) {
    return (
      <DashboardRouteProvider roleSlug={roleSlug}>
        <QuickActionPanelProvider enabled={Boolean(activeWorkspace)}>
          <OperationalShell me={me} subpath={subpath} roleSlug={roleSlug}>
            {children}
          </OperationalShell>
        </QuickActionPanelProvider>
      </DashboardRouteProvider>
    )
  }

  const dockedPanel = resolveDockedPanel(
    dock,
    isWideDesktop,
    Boolean(activeWorkspace),
    isSuperAdmin
  )
  const mainContent = (
    <SidebarInset className="h-svh min-w-0 overflow-y-auto overflow-x-clip">
      <DashboardHeader
        pathname={pathname}
        status={status}
        isSuperAdmin={isSuperAdmin}
        chatOpen={dock.chatOpen}
        notificationsOpen={dock.notificationsOpen}
        revenueOpen={dock.revenueOpen}
        approvalsOpen={dock.approvalsOpen}
        onToggleChat={activeWorkspace ? toggleChat : undefined}
        onToggleNotifications={activeWorkspace || isSuperAdmin ? toggleNotifications : undefined}
        onToggleRevenue={activeWorkspace && status.canReadRevenue ? toggleRevenue : undefined}
        onToggleApprovals={activeWorkspace && status.canReadAi ? toggleApprovals : undefined}
      />
      <OfflineBanner />
      <PlatformStatusBanners isSuperAdmin={isSuperAdmin} />
      <KitchenOrderAlertBanner
        workspaceId={activeWorkspace?.workspaceId}
        permissions={permissions}
        isOnKitchenPage={false}
      />
      <div className="@container/main w-full min-w-0 flex-1 px-4 pt-6 pb-20 sm:px-6 md:pb-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl min-w-0">{children}</div>
      </div>
      <MobileBottomNav
        pathname={pathname}
        roleSlug={roleSlug}
        isSuperAdmin={isSuperAdmin}
        permissions={permissions}
        pendingApprovalsCount={status.pendingApprovalsCount}
      />
    </SidebarInset>
  )

  return (
    <DashboardRouteProvider roleSlug={roleSlug}>
      <QuickActionPanelProvider
        enabled={Boolean(activeWorkspace) || isSuperAdmin}
        panelsEnabled={Boolean(activeWorkspace)}
      >
        <SidebarProvider defaultOpen={defaultOpen}>
          <DashboardSidebar
            me={me}
            pathname={pathname}
            roleSlug={roleSlug}
            permissions={permissions}
            pendingApprovalsCount={status.pendingApprovalsCount}
          />
          <DashboardDockedPanel
            mainContent={mainContent}
            dockedPanel={dockedPanel}
            status={status}
            userName={me?.user.name ?? 'Pemilik'}
            permissions={permissions}
            workspaceId={activeWorkspace?.workspaceId}
            isSuperAdmin={isSuperAdmin}
            pinned={dock.chatPinned}
            closing={dock.chatClosing}
            openSeq={dock.openSeq}
            onTogglePin={dock.togglePin}
            onClose={dock.closeDocked}
          />
          <DashboardOverlays
            me={me}
            roleSlug={roleSlug}
            permissions={permissions}
            status={status}
            isWideDesktop={isWideDesktop}
            dock={dock}
            toggleChat={toggleChat}
          />
        </SidebarProvider>
      </QuickActionPanelProvider>
    </DashboardRouteProvider>
  )
}
