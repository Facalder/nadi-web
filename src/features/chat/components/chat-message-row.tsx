'use client'

import { memo, useState } from 'react'
import { ArrowBendDownRightIcon, CheckCircleIcon, CopyIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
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
import { decodeChatQuestions } from '@/shared/chat-question'
import { formatDateTimeId } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import { ChatQuestionCard } from './chat-question-card'
import { detectChatChart } from '../lib/chat-chart-intent'
import type { ChatMessage, CreateWorkflowPayload } from '../types'
import { ChatChartCard } from './chat-chart-card'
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
      {copied ? (
        <CheckCircleIcon weight="duotone" aria-hidden="true" />
      ) : (
        <CopyIcon weight="duotone" aria-hidden="true" />
      )}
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
  const questions = decodeChatQuestions(items)
  if (questions.length > 0) {
    return (
      <div className="chat-surface-enter min-w-0 pt-1 @[28rem]/panel:pl-10">
        <ChatQuestionCard questions={questions} onAnswer={onPick} />
      </div>
    )
  }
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
  animateReply,
  retryPrompt,
  onPickPrompt
}: {
  msg: ChatMessage
  isUser: boolean
  sending: boolean
  animateReply: boolean
  retryPrompt?: string
  onPickPrompt: (prompt: string) => void
}) {
  if (!isUser && msg.status === 'processing') {
    return (
      <Trace>
        <TraceLine status="running">
          <Spinner aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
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
            <FluidMessageText text={msg.content} animate={animateReply} />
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

export const ChatMessageRow = memo(function ChatMessageRow({
  msg,
  canApprove,
  canManageWorkflows,
  sending,
  isLatestAssistant,
  animateReply = false,
  suggestedWorkflow,
  prompt,
  permissions,
  onPickPrompt,
  onWorkflowConfirmed,
  onWorkflowDismiss
}: {
  msg: ChatMessage
  canApprove: boolean
  canManageWorkflows: boolean
  sending: boolean
  isLatestAssistant: boolean
  animateReply?: boolean
  suggestedWorkflow: CreateWorkflowPayload | null
  prompt?: string
  permissions: readonly Permission[]
  onPickPrompt: (prompt: string) => void
  onWorkflowConfirmed: () => void
  onWorkflowDismiss: () => void
}) {
  const isUser = msg.role === 'user'
  const answered = !isUser && msg.status !== 'processing' && msg.status !== 'failed'
  const chartKind = answered && !msg.proposal && prompt ? detectChatChart(prompt) : null

  return (
    <MessageScrollerItem messageId={msg.id} scrollAnchor={isUser}>
      <div className="flex flex-col gap-2">
        <Message
          align={isUser ? 'end' : 'start'}
          className={!isUser && animateReply ? 'chat-surface-enter' : undefined}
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
              animateReply={animateReply}
              retryPrompt={prompt}
              onPickPrompt={onPickPrompt}
            />
          </MessageContent>
        </Message>
        {chartKind && prompt && (
          <div className="min-w-0 pl-0 @[28rem]/panel:pl-10">
            <ChatChartCard
              kind={chartKind}
              prompt={prompt}
              canSales={hasPermission(permissions, 'forecast:read')}
              canCashflow={hasPermission(permissions, 'cashflow:read')}
            />
          </div>
        )}
        {!isUser && msg.proposal && (
          <div className="min-w-0 pl-0 @[28rem]/panel:pl-10">
            <ChatProposalAlert proposal={msg.proposal} canApprove={canApprove} />
          </div>
        )}
        {!isUser && suggestedWorkflow && canManageWorkflows && (
          <div className="min-w-0 pl-0 @[28rem]/panel:pl-10">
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
})
