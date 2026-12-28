'use client'

import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { hasPermission, type Permission } from '@/shared/permissions'
import { useChatPanelController } from '../hooks/use-chat-panel-controller'
import { isStopRequest, useMenuAlternatives } from '../hooks/use-menu-alternatives'
import { ChatComposer } from './chat-composer'
import { ChatMessageList } from './chat-message-list'
import { ChatPanelHeader } from './chat-panel-header'
import { ChatWorkflowsTab } from './chat-workflows-tab'
import type { ChatMessage } from '../types'

const NO_MESSAGES: readonly ChatMessage[] = []

function ChatModeTabs({
  tab,
  onChange
}: {
  tab: 'chat' | 'workflows'
  onChange: (next: 'chat' | 'workflows') => void
}) {
  return (
    <div className="shrink-0 border-b border-border px-4 py-2">
      <Tabs
        value={tab}
        onValueChange={(value) => onChange(value === 'workflows' ? 'workflows' : 'chat')}
      >
        <TabsList className="w-full" aria-label="Mode asisten">
          <TabsTrigger value="chat" className="flex-1">
            Obrolan
          </TabsTrigger>
          <TabsTrigger value="workflows" className="flex-1">
            Otomatis
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}

export function ChatPanel({
  workspaceId,
  userName,
  permissions,
  pinned,
  onTogglePin,
  onClose
}: {
  workspaceId?: string
  userName: string
  permissions: readonly Permission[]
  pinned?: boolean
  onTogglePin?: () => void
  onClose: () => void
}) {
  const canReadWorkflows = hasPermission(permissions, 'ai:read')
  const ctrl = useChatPanelController(workspaceId, pinned, onClose)
  const isBusy = ctrl.sendMutation.isPending || ctrl.hasServerProcessing
  const alternatives = useMenuAlternatives({
    threadId: ctrl.activeThreadId,
    messages: ctrl.messagesQuery.data ?? NO_MESSAGES,
    sending: isBusy,
    send: (text) => void ctrl.handleSend(text, { keepDraft: true })
  })
  const handleSubmit = (text: string) => {
    alternatives.setStopped(isStopRequest(text))
    void ctrl.handleSend(text)
  }
  const handleRetry = () => {
    void ctrl.threadsQuery.refetch()
    if (ctrl.activeThreadId) void ctrl.messagesQuery.refetch()
  }

  return (
    <aside
      aria-label="Panel asisten toko"
      className="flex h-full min-h-0 flex-col bg-background text-foreground"
    >
      <ChatPanelHeader
        mode={ctrl.tab}
        threads={ctrl.threadsQuery.data ?? []}
        activeThreadId={ctrl.activeThreadId}
        pinned={pinned}
        onTogglePin={onTogglePin}
        onSelectThread={(threadId) => ctrl.resetChatContext(threadId, false)}
        onNewThread={() => ctrl.resetChatContext(null, true)}
        onClose={onClose}
      />
      {canReadWorkflows && <ChatModeTabs tab={ctrl.tab} onChange={ctrl.setTab} />}
      {ctrl.tab === 'workflows' && canReadWorkflows ? (
        <ChatWorkflowsTab workspaceId={workspaceId} permissions={permissions} />
      ) : (
        <>
          <ChatMessageList
            messages={ctrl.messagesQuery.data ?? []}
            loading={
              ctrl.threadsQuery.isPending ||
              (Boolean(ctrl.activeThreadId) && ctrl.messagesQuery.isPending)
            }
            error={ctrl.threadsQuery.isError || ctrl.messagesQuery.isError}
            pendingUserText={ctrl.pendingUserText}
            suggestedWorkflow={ctrl.suggestedWorkflow}
            userName={userName}
            permissions={permissions}
            sending={isBusy}
            onPickPrompt={handleSubmit}
            onRetry={handleRetry}
            onWorkflowConfirmed={() => ctrl.setSuggestedWorkflow(null)}
            onWorkflowDismiss={() => ctrl.setSuggestedWorkflow(null)}
          />
          {alternatives.canStop && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-[var(--surface-footer)] px-4 py-2">
              <span className="text-xs text-muted-foreground">
                Kalau ditolak, asisten mencari menu lain.
              </span>
              <Button type="button" variant="outline" onClick={() => alternatives.setStopped(true)}>
                Cukup
              </Button>
            </div>
          )}
          <ChatComposer
            inputRef={ctrl.inputRef}
            draft={ctrl.draft}
            attachments={ctrl.attachments}
            pending={isBusy}
            errorMessage={ctrl.sendError}
            permissions={permissions}
            onChange={ctrl.setDraft}
            onAddAttachments={(items) => ctrl.setAttachments((prev) => [...prev, ...items])}
            onRemoveAttachment={(id) =>
              ctrl.setAttachments((prev) => prev.filter((item) => item.id !== id))
            }
            onAttachmentError={ctrl.setSendError}
            onSubmit={() => handleSubmit(ctrl.draft)}
            onDismissError={() => ctrl.setSendError(null)}
          />
        </>
      )}
    </aside>
  )
}
