'use client'

import { usePathname } from 'next/navigation'
import { useCallback, type ReactNode } from 'react'
import { DashboardHeader } from '@/components/layout/dashboard-header'
import { DashboardRouteProvider } from '@/components/layout/dashboard-route-context'
import { DashboardSidebarNav } from '@/components/layout/dashboard-sidebar-nav'
import { OfflineBanner } from '@/components/layout/offline-banner'
import { OperationalShell } from '@/components/layout/operational-shell'
import { QuickActionProvider } from '@/components/layout/quick-action-context'
import { QuickActionSheets } from '@/components/layout/quick-action-sheets'
import { QuickCommandPalette } from '@/components/layout/quick-command-palette'
import { SidebarAccountMenu } from '@/components/layout/sidebar-account-menu'
import {
  useChatDockState,
  useChatShortcut,
  useIsWideDesktop
} from '@/components/layout/use-chat-dock'
import { useHeaderStatus, type HeaderStatus } from '@/components/layout/use-header-status'
import { WorkspaceSwitcher } from '@/components/layout/workspace-switcher'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Sidebar, SidebarInset, SidebarProvider, SidebarRail } from '@/components/ui/sidebar'
import { useAuthMeQuery, type AuthMeDto } from '@/features/auth'
import { ChatPanel, ChatSheet } from '@/features/chat'
import { KitchenOrderAlertBanner } from '@/features/kitchen'
import type { Permission } from '@/shared/permissions'
import { isOperationalSubpath, parseDashboardPath, resolveWorkspaceRoleSlug } from '@/shared/routes'

function DashboardDockedPanel({
  mainContent,
  userName,
  permissions,
  workspaceId,
  pinned,
  closing,
  onTogglePin,
  onClose
}: {
  mainContent: ReactNode
  userName: string
  permissions: readonly Permission[]
  workspaceId: string | undefined
  pinned: boolean
  closing: boolean
  onTogglePin: () => void
  onClose: () => void
}) {
  return (
    <ResizablePanelGroup orientation="horizontal" className="h-svh min-w-0 flex-1">
      <ResizablePanel id="dashboard-main" defaultSize="70%" minSize="52%">
        {mainContent}
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel id="dashboard-assistant" defaultSize="30%" minSize="24%" maxSize="44%">
        <div
          className={
            closing
              ? 'chat-panel-exit h-svh min-w-0 overflow-hidden'
              : 'chat-panel-enter h-svh min-w-0 overflow-hidden'
          }
        >
          <ChatPanel
            key={workspaceId}
            workspaceId={workspaceId}
            userName={userName}
            permissions={permissions}
            pinned={pinned}
            onTogglePin={onTogglePin}
            onClose={onClose}
          />
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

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
      {activeWorkspace && (!isWideDesktop || !dock.chatPinned) && (
        <ChatSheet
          key={activeWorkspace.workspaceId}
          workspaceId={activeWorkspace.workspaceId}
          open={dock.chatOpen}
          onOpenChange={dock.setChatOpen}
          userName={me?.user.name ?? 'Pemilik'}
          permissions={permissions}
          pinned={isWideDesktop ? dock.chatPinned : undefined}
          onTogglePin={isWideDesktop ? dock.togglePin : undefined}
        />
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
      {activeWorkspace && <QuickActionSheets />}
    </>
  )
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
  const roleSlug = resolveWorkspaceRoleSlug(activeWorkspace)
  const permissions = activeWorkspace?.effectivePermissions ?? []
  const { subpath } = parseDashboardPath(pathname)
  const isOperational = isOperationalSubpath(subpath)
  const status = useHeaderStatus(
    isOperational ? undefined : activeWorkspace?.workspaceId,
    roleSlug,
    permissions
  )
  const isWideDesktop = useIsWideDesktop()
  const dock = useChatDockState(isWideDesktop)
  const toggleChat = useCallback(() => {
    if (dock.chatOpen) dock.closeDocked()
    else dock.setChatOpen(true)
  }, [dock])
  useChatShortcut(!isOperational && Boolean(activeWorkspace), toggleChat)

  if (isOperational) {
    return (
      <DashboardRouteProvider roleSlug={roleSlug}>
        <QuickActionProvider enabled={Boolean(activeWorkspace)}>
          <OperationalShell me={me} subpath={subpath} roleSlug={roleSlug}>
            {children}
          </OperationalShell>
        </QuickActionProvider>
      </DashboardRouteProvider>
    )
  }

  const isDockedOpen = dock.chatOpen && isWideDesktop && dock.chatPinned && Boolean(activeWorkspace)
  const mainContent = (
    <SidebarInset
      className={
        isDockedOpen ? 'h-svh min-w-0 overflow-y-auto overflow-x-clip' : 'min-w-0 overflow-x-clip'
      }
    >
      <DashboardHeader
        pathname={pathname}
        status={status}
        chatOpen={dock.chatOpen}
        onToggleChat={activeWorkspace ? toggleChat : undefined}
      />
      <OfflineBanner />
      <KitchenOrderAlertBanner
        workspaceId={activeWorkspace?.workspaceId}
        permissions={permissions}
        isOnKitchenPage={false}
      />
      <div className="w-full min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
    </SidebarInset>
  )

  return (
    <DashboardRouteProvider roleSlug={roleSlug}>
      <QuickActionProvider enabled={Boolean(activeWorkspace) || me?.user.role === 'super_admin'}>
        <SidebarProvider defaultOpen={defaultOpen}>
          <Sidebar collapsible="icon">
            <WorkspaceSwitcher
              activeWorkspace={activeWorkspace}
              workspaces={me?.workspaces ?? []}
              canCreateWorkspace={Boolean(me?.user.emailVerified)}
            />
            <DashboardSidebarNav
              pathname={pathname}
              roleSlug={roleSlug}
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
          {isDockedOpen ? (
            <DashboardDockedPanel
              mainContent={mainContent}
              userName={me?.user.name ?? 'Pemilik'}
              permissions={permissions}
              workspaceId={activeWorkspace?.workspaceId}
              pinned={dock.chatPinned}
              closing={dock.chatClosing}
              onTogglePin={dock.togglePin}
              onClose={dock.closeDocked}
            />
          ) : (
            mainContent
          )}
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
      </QuickActionProvider>
    </DashboardRouteProvider>
  )
}
