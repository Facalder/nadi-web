'use client'

import { useState } from 'react'
import { ArrowBendDownRightIcon, CheckCircleIcon, CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader
} from '@/components/ui/message'
import { MessageScrollerItem } from '@/components/ui/message-scroller'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle
} from '@/components/ui/trace'
import { formatDateTimeId } from '@/shared/format'
import type { ChatMessage, CreateWorkflowPayload } from '../types'
import { ChatProposalAlert, ChatWorkflowSuggestionAlert } from './chat-proposal-alert'
import { FluidMessageText } from './fluid-message-text'

function CopyReplyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      return
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={copied ? 'Jawaban disalin' : 'Salin jawaban asisten'}
      onClick={() => void handleCopy()}
    >
      {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
    </Button>
  )
}

function FollowupSuggestions({
  items,
  disabled,
  onPick
}: {
  items: readonly string[]
  disabled: boolean
  onPick: (prompt: string) => void
}) {
  if (items.length === 0) return null
  return (
    <div className="chat-surface-enter flex flex-col gap-2 pl-10 pt-1">
      <span className="text-xs font-medium text-muted-foreground">Lanjutkan dengan:</span>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Button
            key={item}
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => onPick(item)}
            className="h-auto min-h-9 max-w-full shrink justify-start rounded-full px-3 py-1.5 text-left text-xs font-medium whitespace-normal"
          >
            <ArrowBendDownRightIcon weight="duotone" aria-hidden="true" className="shrink-0" />
            <span>{item}</span>
          </Button>
        ))}
      </div>
    </div>
  )
}

function ChatMessageBody({
  msg,
  isUser,
  sending,
  retryPrompt,
  onPickPrompt
}: {
  msg: ChatMessage
  isUser: boolean
  sending: boolean
  retryPrompt?: string
  onPickPrompt: (prompt: string) => void
}) {
  if (!isUser && msg.status === 'processing') {
    return (
      <Trace>
        <TraceLine status="running">
          <TraceTitle>Asisten sedang menyiapkan jawaban…</TraceTitle>
        </TraceLine>
      </Trace>
    )
  }
  if (!isUser && msg.status === 'failed') {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {msg.content || 'Gagal menyiapkan jawaban. Coba kirim ulang.'}
        </AlertDescription>
        {retryPrompt && (
          <AlertAction>
            <Button
              type="button"
              variant="outline"
              disabled={sending}
              onClick={() => onPickPrompt(retryPrompt)}
            >
              Coba lagi
            </Button>
          </AlertAction>
        )}
      </Alert>
    )
  }
  return (
    <>
      <Bubble variant={isUser ? 'default' : 'muted'} align={isUser ? 'end' : 'start'}>
        <BubbleContent>
          {isUser ? (
            <span className="whitespace-pre-wrap">{msg.content}</span>
          ) : (
            <FluidMessageText text={msg.content} />
          )}
        </BubbleContent>
      </Bubble>
      <MessageFooter className="flex items-center gap-1">
        <span>{formatDateTimeId(msg.createdAt)}</span>
        {!isUser && <CopyReplyButton text={msg.content} />}
      </MessageFooter>
    </>
  )
}

export function ChatMessageRow({
  msg,
  canApprove,
  canManageWorkflows,
  sending,
  isLatestAssistant,
  suggestedWorkflow,
  retryPrompt,
  onPickPrompt,
  onWorkflowConfirmed,
  onWorkflowDismiss
}: {
  msg: ChatMessage
  canApprove: boolean
  canManageWorkflows: boolean
  sending: boolean
  isLatestAssistant: boolean
  suggestedWorkflow: CreateWorkflowPayload | null
  retryPrompt?: string
  onPickPrompt: (prompt: string) => void
  onWorkflowConfirmed: () => void
  onWorkflowDismiss: () => void
}) {
  const isUser = msg.role === 'user'

  return (
    <MessageScrollerItem messageId={msg.id} scrollAnchor={isUser}>
      <div className="flex flex-col gap-2">
        <Message
          align={isUser ? 'end' : 'start'}
          className={isUser ? undefined : 'chat-surface-enter'}
        >
          {!isUser && (
            <MessageAvatar>
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                  N
                </AvatarFallback>
              </Avatar>
            </MessageAvatar>
          )}
          <MessageContent>
            <MessageHeader>{isUser ? 'Kamu' : 'Asisten'}</MessageHeader>
            {!isUser && msg.traces.length > 0 && (
              <Trace>
                <TraceCollapsible>
                  <TraceCollapsibleTrigger>
                    <TraceLine>
                      <TraceTitle>Langkah pemeriksaan ({msg.traces.length})</TraceTitle>
                    </TraceLine>
                  </TraceCollapsibleTrigger>
                  <TraceCollapsibleContent>
                    {msg.traces.map((step) => (
                      <TraceLine
                        key={step.title}
                        status={step.status === 'error' ? 'error' : undefined}
                      >
                        <TraceIcon>
                          <CheckCircleIcon weight="duotone" aria-hidden="true" />
                        </TraceIcon>
                        <TraceTitle>{step.title}</TraceTitle>
                      </TraceLine>
                    ))}
                  </TraceCollapsibleContent>
                </TraceCollapsible>
              </Trace>
            )}
            <ChatMessageBody
              msg={msg}
              isUser={isUser}
              sending={sending}
              retryPrompt={retryPrompt}
              onPickPrompt={onPickPrompt}
            />
          </MessageContent>
        </Message>
        {!isUser && msg.proposal && (
          <div className="pl-10">
            <ChatProposalAlert proposal={msg.proposal} canApprove={canApprove} />
          </div>
        )}
        {!isUser && suggestedWorkflow && canManageWorkflows && (
          <div className="pl-10">
            <ChatWorkflowSuggestionAlert
              suggestion={suggestedWorkflow}
              onConfirmed={onWorkflowConfirmed}
              onDismiss={onWorkflowDismiss}
            />
          </div>
        )}
        {!isUser && isLatestAssistant && !sending && (
          <FollowupSuggestions items={msg.followups} disabled={sending} onPick={onPickPrompt} />
        )}
      </div>
    </MessageScrollerItem>
  )
}
