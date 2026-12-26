'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useState, useSyncExternalStore, type ReactNode } from 'react'
import { DashboardHeader } from '@/components/layout/dashboard-header'
import { DashboardRouteProvider } from '@/components/layout/dashboard-route-context'
import { DashboardSidebarNav } from '@/components/layout/dashboard-sidebar-nav'
import { OfflineBanner } from '@/components/layout/offline-banner'
import { OperationalShell } from '@/components/layout/operational-shell'
import { SidebarAccountMenu } from '@/components/layout/sidebar-account-menu'
import { useHeaderStatus } from '@/components/layout/use-header-status'
import { WorkspaceSwitcher } from '@/components/layout/workspace-switcher'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Sidebar, SidebarInset, SidebarProvider, SidebarRail } from '@/components/ui/sidebar'
import { useAuthMeQuery } from '@/features/auth'
import { ChatFab, ChatPanel, ChatSheet } from '@/features/chat'
import { KitchenOrderAlertBanner } from '@/features/kitchen'
import { isOperationalSubpath, parseDashboardPath, resolveWorkspaceRoleSlug } from '@/shared/routes'

const CHAT_PIN_KEY = 'nadi:chat:pinned'
const CHAT_OPEN_KEY = 'nadi:chat:open'

function subscribeWideDesktop(callback: () => void) {
  const mq = window.matchMedia('(min-width: 1280px)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function useIsWideDesktop() {
  return useSyncExternalStore(
    subscribeWideDesktop,
    () => window.matchMedia('(min-width: 1280px)').matches,
    () => false
  )
}

function readBoolStorage(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : raw === 'true'
  } catch {
    return fallback
  }
}

function writeBoolStorage(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    return
  }
}

function useChatDockState(isWideDesktop: boolean) {
  const [hydrated, setHydrated] = useState(false)
  const [chatOpenState, setChatOpenState] = useState(false)
  const [chatClosing, setChatClosing] = useState(false)
  const [chatPinnedState, setChatPinnedState] = useState(true)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const chatPinned = hydrated
    ? chatPinnedState
    : mounted
      ? readBoolStorage(CHAT_PIN_KEY, true)
      : true
  const chatOpen = hydrated
    ? chatOpenState
    : mounted && isWideDesktop && chatPinned
      ? readBoolStorage(CHAT_OPEN_KEY, true)
      : false

  const setChatOpen = useCallback(
    (next: boolean) => {
      setHydrated(true)
      setChatPinnedState(chatPinned)
      setChatOpenState(next)
      writeBoolStorage(CHAT_OPEN_KEY, next)
    },
    [chatPinned]
  )

  const togglePin = useCallback(() => {
    const next = !chatPinned
    setHydrated(true)
    setChatPinnedState(next)
    setChatOpenState(chatOpen)
    writeBoolStorage(CHAT_PIN_KEY, next)
    writeBoolStorage(CHAT_OPEN_KEY, chatOpen)
  }, [chatPinned, chatOpen])

  const closeDocked = useCallback(() => {
    if (!isWideDesktop || !chatPinned) {
      setChatOpen(false)
      return
    }
    setChatClosing(true)
    window.setTimeout(() => {
      setChatOpen(false)
      setChatClosing(false)
    }, 180)
  }, [isWideDesktop, chatPinned, setChatOpen])

  return { chatOpen, setChatOpen, chatClosing, chatPinned, togglePin, closeDocked }
}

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
  permissions: readonly import('@/shared/permissions').Permission[]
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

  if (isOperational) {
    return (
      <DashboardRouteProvider roleSlug={roleSlug}>
        <OperationalShell me={me} subpath={subpath}>
          {children}
        </OperationalShell>
      </DashboardRouteProvider>
    )
  }

  const isDockedOpen = dock.chatOpen && isWideDesktop && dock.chatPinned && Boolean(activeWorkspace)
  const contentPadding =
    activeWorkspace && !dock.chatOpen
      ? 'w-full min-w-0 flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pb-8 lg:px-8'
      : 'w-full min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8'

  const mainContent = (
    <SidebarInset
      className={
        isDockedOpen ? 'h-svh min-w-0 overflow-y-auto overflow-x-clip' : 'min-w-0 overflow-x-clip'
      }
    >
      <DashboardHeader pathname={pathname} status={status} />
      <OfflineBanner />
      <KitchenOrderAlertBanner
        workspaceId={activeWorkspace?.workspaceId}
        permissions={permissions}
        isOnKitchenPage={false}
      />
      <div className={contentPadding}>{children}</div>
    </SidebarInset>
  )

  return (
    <DashboardRouteProvider roleSlug={roleSlug}>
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

        {activeWorkspace && !dock.chatOpen && <ChatFab onClick={() => dock.setChatOpen(true)} />}
      </SidebarProvider>
    </DashboardRouteProvider>
  )
}
