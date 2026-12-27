'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowSquareOutIcon, CheckIcon, ClockCountdownIcon, InfoIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { ProposalBreakdown } from '@/features/approvals'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { WORKFLOW_ACTION_LABELS, WORKFLOW_TRIGGER_LABELS } from '@/shared/chat-schemas'
import { AI_PROPOSAL_STATUS_LABELS, formatIdr } from '@/shared/format'
import { cn } from 'cn'
import { useDecideChatProposalMutation, useWorkflowMutations } from '../hooks/use-chat'
import type { ChatProposalCard, CreateWorkflowPayload } from '../types'

export function ChatProposalAlert({
  proposal,
  canApprove
}: {
  proposal: ChatProposalCard
  canApprove: boolean
}) {
  const routes = useDashboardRoutes()
  const decide = useDecideChatProposalMutation()
  const [excludedIds, setExcludedIds] = useState<string[]>([])
  const isPending = proposal.status === 'pending_approval'
  const isBatch = proposal.actionType === 'catalog_batch_apply'

  function toggleExclude(id: string) {
    setExcludedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  function handleApprove() {
    const modifiedPayload =
      isBatch && excludedIds.length > 0 ? { ...proposal.proposedPayload, excludedIds } : undefined
    decide.mutate({ proposalId: proposal.id, decision: 'approve', modifiedPayload })
  }

  return (
    <Alert variant={isPending ? 'info' : 'default'} role="status" className="chat-surface-enter">
      <InfoIcon weight="duotone" aria-hidden="true" />
      <AlertTitle>{proposal.title}</AlertTitle>
      <AlertDescription className="space-y-1.5">
        <p>{proposal.rationaleSummary}</p>
        <ProposalBreakdown
          item={{ ...proposal, customerName: null }}
          excludedIds={isBatch ? excludedIds : undefined}
          onToggleExclude={isBatch && isPending ? toggleExclude : undefined}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {proposal.estimatedImpactIdr > 0 && (
            <span className="font-medium text-foreground">
              Perkiraan dampak: {formatIdr(proposal.estimatedImpactIdr)}
            </span>
          )}
          {isPending && (
            <Link
              href={routes.APPROVALS}
              className="inline-flex items-center gap-1 font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <span>Ubah di Perlu Keputusan</span>
              <ArrowSquareOutIcon weight="duotone" className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </AlertDescription>
      {isPending && canApprove ? (
        <AlertAction className="px-3 py-2.5">
          <div className="grid w-full grid-cols-2 gap-2">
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
              onClick={handleApprove}
            >
              <CheckIcon aria-hidden="true" />
              <span>
                {decide.isPending ? 'Menjalankan…' : isBatch ? 'Setujui semua' : 'Setujui'}
              </span>
            </Button>
          </div>
        </AlertAction>
      ) : (
        <AlertAction className="justify-between px-3 py-2.5">
          <Badge variant="outline">{AI_PROPOSAL_STATUS_LABELS[proposal.status]}</Badge>
          <Link
            href={routes.APPROVALS}
            className={cn(buttonVariants({ variant: 'outline' }), 'gap-1.5')}
          >
            <span>Buka Perlu Keputusan</span>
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
