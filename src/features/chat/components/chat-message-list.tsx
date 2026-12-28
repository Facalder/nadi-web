'use client'

import { useEffect, useState } from 'react'
import { ArrowDownIcon, ListBulletsIcon } from '@phosphor-icons/react'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Marker, MarkerContent } from '@/components/ui/marker'
import { Message, MessageAvatar, MessageContent, MessageHeader } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerVisibility
} from '@/components/ui/message-scroller'
import { Trace, TraceLine, TraceTitle } from '@/components/ui/trace'
import { hasPermission, type Permission } from '@/shared/permissions'
import type { ChatMessage, CreateWorkflowPayload } from '../types'
import { ChatMessageRow } from './chat-message-row'
import { ChatTemplatePicker } from './chat-template-picker'

function AutoScrollFollower({ trigger }: { trigger: string }) {
  const { scrollToEnd } = useMessageScroller()
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      scrollToEnd({ behavior: reduced ? 'auto' : 'smooth' })
    })
    return () => window.cancelAnimationFrame(id)
  }, [trigger, scrollToEnd])
  return null
}

function ChatSectionJumper({ sections }: { sections: readonly ChatMessage[] }) {
  const { scrollToMessage, scrollToEnd } = useMessageScroller()
  const { currentAnchorId } = useMessageScrollerVisibility()

  if (sections.length < 2) return null

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 py-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Loncat ke bagian percakapan"
          render={
            <Button
              type="button"
              variant="ghost"
              className="min-w-0 max-w-full shrink gap-1.5 px-2 text-xs"
            />
          }
        >
          <ListBulletsIcon className="shrink-0" aria-hidden="true" />
          <span className="truncate">Bagian ({sections.length})</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-72 w-72 overflow-y-auto">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Bagian Percakapan</DropdownMenuLabel>
            {sections.map((section, idx) => (
              <DropdownMenuItem
                key={section.id}
                onClick={() => scrollToMessage(section.id, { behavior: 'smooth', align: 'start' })}
                className="flex items-center gap-2 py-2"
              >
                <span className="shrink-0 text-xs text-muted-foreground">{idx + 1}.</span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {section.id === currentAnchorId
                    ? `${section.content} (Saat ini)`
                    : section.content}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => scrollToEnd({ behavior: 'smooth' })}>
              <ArrowDownIcon aria-hidden="true" />
              <span>Ke pesan terbaru</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        type="button"
        variant="ghost"
        aria-label="Gulir ke pesan terbaru"
        onClick={() => scrollToEnd({ behavior: 'smooth' })}
        className="gap-1 px-2 text-xs text-muted-foreground"
      >
        <ArrowDownIcon aria-hidden="true" />
        <span>Terbaru</span>
      </Button>
    </div>
  )
}

function PendingChatIndicators({
  pendingUserText,
  sending
}: {
  pendingUserText: string | null
  sending: boolean
}) {
  return (
    <>
      {pendingUserText && (
        <MessageScrollerItem messageId="pending-user">
          <Message align="end" className="chat-surface-enter">
            <MessageContent>
              <MessageHeader>Kamu</MessageHeader>
              <Bubble variant="default" align="end">
                <BubbleContent className="whitespace-pre-wrap">{pendingUserText}</BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        </MessageScrollerItem>
      )}
      {sending && (
        <MessageScrollerItem messageId="assistant-thinking">
          <Message align="start" className="chat-surface-enter">
            <MessageAvatar>
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                  N
                </AvatarFallback>
              </Avatar>
            </MessageAvatar>
            <MessageContent>
              <Trace>
                <TraceLine status="running">
                  <Spinner aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  <TraceTitle>Asisten sedang menyiapkan jawaban…</TraceTitle>
                </TraceLine>
              </Trace>
            </MessageContent>
          </Message>
        </MessageScrollerItem>
      )}
    </>
  )
}

function promptBefore(messages: readonly ChatMessage[], index: number) {
  return messages.slice(0, index).findLast((item) => item.role === 'user')?.content
}

export function ChatMessageList({
  messages,
  loading,
  error,
  pendingUserText,
  suggestedWorkflow,
  userName,
  permissions,
  sending,
  onPickPrompt,
  onRetry,
  onWorkflowConfirmed,
  onWorkflowDismiss
}: {
  messages: readonly ChatMessage[]
  loading: boolean
  error: boolean
  pendingUserText: string | null
  suggestedWorkflow: { messageId: string; payload: CreateWorkflowPayload } | null
  userName: string
  permissions: readonly Permission[]
  sending: boolean
  onPickPrompt: (prompt: string) => void
  onRetry: () => void
  onWorkflowConfirmed: () => void
  onWorkflowDismiss: () => void
}) {
  const canApprove = hasPermission(permissions, 'ai:approve_critical')
  const canManageWorkflows = hasPermission(permissions, 'ai:approve_draft')
  const [initialIds] = useState(
    () => new Set(messages.filter((m) => m.status !== 'processing').map((m) => m.id))
  )
  const lastAssistantId = [...messages].reverse().find((item) => item.role === 'assistant')?.id
  const hasServerProcessing = messages.some((item) => item.status === 'processing')
  const userSections = messages.filter((item) => item.role === 'user')
  const scrollTrigger = `${messages.length}:${pendingUserText ?? ''}:${sending ? 1 : 0}:${hasServerProcessing ? 1 : 0}`

  if (loading && messages.length === 0 && !pendingUserText) {
    return (
      <div className="flex-1 overflow-y-auto p-4">
        <DataLoadingState rows={3} />
      </div>
    )
  }

  if (error && messages.length === 0 && !pendingUserText) {
    return (
      <div className="flex-1 overflow-y-auto p-4">
        <DataErrorState onRetry={onRetry} />
      </div>
    )
  }

  if (messages.length === 0 && !sending && !pendingUserText) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <ChatTemplatePicker
          userName={userName}
          permissions={permissions}
          disabled={sending}
          onPick={onPickPrompt}
        />
      </div>
    )
  }

  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <AutoScrollFollower trigger={scrollTrigger} />
      <ChatSectionJumper sections={userSections} />
      <MessageScroller className="flex-1">
        <MessageScrollerViewport className="px-4 py-4">
          <MessageScrollerContent className="gap-5">
            <MessageScrollerItem messageId="marker-start">
              <Marker variant="separator">
                <MarkerContent>Percakapan asisten toko</MarkerContent>
              </Marker>
            </MessageScrollerItem>
            {messages.map((msg, idx) => {
              return (
                <ChatMessageRow
                  key={msg.id}
                  msg={msg}
                  canApprove={canApprove}
                  canManageWorkflows={canManageWorkflows}
                  sending={sending || hasServerProcessing}
                  isLatestAssistant={msg.id === lastAssistantId}
                  animateReply={
                    msg.role === 'assistant' &&
                    msg.status !== 'processing' &&
                    !initialIds.has(msg.id)
                  }
                  suggestedWorkflow={
                    suggestedWorkflow?.messageId === msg.id ? suggestedWorkflow.payload : null
                  }
                  prompt={msg.role === 'assistant' ? promptBefore(messages, idx) : undefined}
                  permissions={permissions}
                  onPickPrompt={onPickPrompt}
                  onWorkflowConfirmed={onWorkflowConfirmed}
                  onWorkflowDismiss={onWorkflowDismiss}
                />
              )
            })}
            <PendingChatIndicators
              pendingUserText={hasServerProcessing ? null : pendingUserText}
              sending={sending && !hasServerProcessing}
            />
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton direction="end" size="default" className="gap-1.5 px-3">
          <ArrowDownIcon aria-hidden="true" />
          <span className="text-xs">Ke bawah</span>
        </MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
