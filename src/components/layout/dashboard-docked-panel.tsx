'use client'

import type { ReactNode } from 'react'
import { ApprovalsPanel } from '@/components/layout/approvals-panel'
import { RevenuePanel } from '@/components/layout/revenue-panel'
import type { DockPanelKind } from '@/components/layout/use-chat-dock'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { AdminAlertPanel } from '@/features/admin'
import { ChatPanel } from '@/features/chat'
import { NotificationPanel } from '@/features/notifications'
import type { Permission } from '@/shared/permissions'

export function DashboardDockedPanel({
  mainContent,
  dockedPanel,
  status,
  userName,
  permissions,
  workspaceId,
  isSuperAdmin = false,
  pinned,
  closing,
  openSeq = 0,
  onTogglePin,
  onClose
}: {
  mainContent: ReactNode
  dockedPanel: DockPanelKind | null
  status: HeaderStatus
  userName: string
  permissions: readonly Permission[]
  workspaceId: string | undefined
  isSuperAdmin?: boolean
  pinned: boolean
  closing: boolean
  openSeq?: number
  onTogglePin: () => void
  onClose: () => void
}) {
  const isDockedOpen = dockedPanel !== null
  return (
    <ResizablePanelGroup orientation="horizontal" className="h-svh min-w-0 flex-1">
      <ResizablePanel id="dashboard-main" defaultSize={isDockedOpen ? '62%' : '100%'} minSize="46%">
        {mainContent}
      </ResizablePanel>
      {isDockedOpen && (
        <>
          <ResizableHandle
            withHandle
            className={
              closing
                ? 'opacity-0 transition-opacity duration-200'
                : 'transition-opacity duration-200'
            }
          />
          <ResizablePanel id="dashboard-side-panel" defaultSize={420} minSize={400} maxSize="52%">
            <div
              key={`${dockedPanel}-${openSeq}`}
              className={
                closing
                  ? '@container/panel chat-panel-exit h-svh min-w-0 overflow-hidden'
                  : '@container/panel chat-panel-enter h-svh min-w-0 overflow-hidden'
              }
            >
              {dockedPanel === 'notifications' ? (
                isSuperAdmin ? (
                  <AdminAlertPanel pinned={pinned} onTogglePin={onTogglePin} onClose={onClose} />
                ) : (
                  <NotificationPanel
                    key={`notif-${workspaceId}`}
                    workspaceId={workspaceId}
                    pinned={pinned}
                    onTogglePin={onTogglePin}
                    onClose={onClose}
                  />
                )
              ) : dockedPanel === 'revenue' ? (
                <RevenuePanel
                  key={`rev-${workspaceId}`}
                  status={status}
                  pinned={pinned}
                  onTogglePin={onTogglePin}
                  onClose={onClose}
                />
              ) : dockedPanel === 'approvals' ? (
                <ApprovalsPanel
                  key={`approvals-${workspaceId}`}
                  pinned={pinned}
                  onTogglePin={onTogglePin}
                  onClose={onClose}
                />
              ) : (
                <ChatPanel
                  key={workspaceId}
                  workspaceId={workspaceId}
                  userName={userName}
                  permissions={permissions}
                  pinned={pinned}
                  onTogglePin={onTogglePin}
                  onClose={onClose}
                />
              )}
            </div>
          </ResizablePanel>
        </>
      )}
    </ResizablePanelGroup>
  )
}
