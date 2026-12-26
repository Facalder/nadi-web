'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowSquareOutIcon, CheckIcon, ClockCountdownIcon, InfoIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { WORKFLOW_ACTION_LABELS, WORKFLOW_TRIGGER_LABELS } from '@/shared/chat-schemas'
import { AI_ACTION_TYPE_LABELS, AI_PROPOSAL_STATUS_LABELS, formatIdr } from '@/shared/format'
import { cn } from 'cn'
import { useDecideChatProposalMutation, useWorkflowMutations } from '../hooks/use-chat'
import type { ChatProposalCard, CreateWorkflowPayload } from '../types'

export function ChatProposalAlert({
  proposal,
  threadId,
  canApprove
}: {
  proposal: ChatProposalCard
  threadId: string | null
  canApprove: boolean
}) {
  const routes = useDashboardRoutes()
  const decide = useDecideChatProposalMutation(threadId)
  const isPending = proposal.status === 'pending_approval'

  return (
    <Alert variant={isPending ? 'info' : 'default'} role="status" className="chat-surface-enter">
      <InfoIcon weight="duotone" aria-hidden="true" />
      <AlertTitle className="flex flex-wrap items-center gap-2">
        <span>{proposal.title}</span>
        <Badge variant="secondary">{AI_ACTION_TYPE_LABELS[proposal.actionType]}</Badge>
      </AlertTitle>
      <AlertDescription className="space-y-1.5">
        <p>{proposal.rationaleSummary}</p>
        {proposal.estimatedImpactIdr > 0 && (
          <p className="text-xs font-medium text-foreground">
            Perkiraan dampak: {formatIdr(proposal.estimatedImpactIdr)}
          </p>
        )}
      </AlertDescription>
      {isPending && canApprove ? (
        <AlertAction className="flex-col items-stretch gap-2 px-3 py-2.5">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ proposalId: proposal.id, decision: 'reject' })}
            >
              Tolak
            </Button>
            <Button
              type="button"
              variant="default"
              className="w-full"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ proposalId: proposal.id, decision: 'approve' })}
            >
              <CheckIcon aria-hidden="true" />
              <span>{decide.isPending ? 'Menjalankan…' : 'Setujui'}</span>
            </Button>
          </div>
          <Link
            href={routes.APPROVALS}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'w-full justify-center gap-1.5 text-muted-foreground hover:text-foreground'
            )}
          >
            <span>Lihat rincian</span>
            <ArrowSquareOutIcon weight="duotone" aria-hidden="true" />
          </Link>
        </AlertAction>
      ) : (
        <AlertAction className="justify-between px-3 py-2.5">
          <Badge variant="outline">{AI_PROPOSAL_STATUS_LABELS[proposal.status]}</Badge>
          <Link
            href={routes.APPROVALS}
            className={cn(buttonVariants({ variant: 'outline' }), 'gap-1.5')}
          >
            <span>Lihat rincian</span>
            <ArrowSquareOutIcon weight="duotone" aria-hidden="true" />
          </Link>
        </AlertAction>
      )}
    </Alert>
  )
}

export function ChatWorkflowSuggestionAlert({
  suggestion,
  onConfirmed,
  onDismiss
}: {
  suggestion: CreateWorkflowPayload
  onConfirmed: () => void
  onDismiss: () => void
}) {
  const { create } = useWorkflowMutations()
  const [activated, setActivated] = useState(false)

  return (
    <Alert variant={activated ? 'success' : 'info'} role="status" className="chat-surface-enter">
      <ClockCountdownIcon weight="duotone" aria-hidden="true" />
      <AlertTitle className="flex flex-wrap items-center gap-2">
        <span>{suggestion.name}</span>
        <Badge variant="secondary">{WORKFLOW_TRIGGER_LABELS[suggestion.triggerType]}</Badge>
      </AlertTitle>
      <AlertDescription>
        {suggestion.description || WORKFLOW_ACTION_LABELS[suggestion.actionType]}
      </AlertDescription>
      <AlertAction className="px-3 py-2.5">
        {activated ? (
          <Badge variant="outline">Aktif di tab Otomatis</Badge>
        ) : (
          <div className="grid w-full grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={create.isPending}
              onClick={onDismiss}
            >
              Nanti Saja
            </Button>
            <Button
              type="button"
              variant="default"
              className="w-full"
              disabled={create.isPending}
              onClick={() =>
                create.mutate(suggestion, {
                  onSuccess: () => {
                    setActivated(true)
                    onConfirmed()
                  }
                })
              }
            >
              <CheckIcon aria-hidden="true" />
              <span>{create.isPending ? 'Mengaktifkan…' : 'Aktifkan'}</span>
            </Button>
          </div>
        )}
      </AlertAction>
    </Alert>
  )
}
