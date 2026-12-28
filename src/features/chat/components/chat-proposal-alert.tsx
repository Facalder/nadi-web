'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowSquareOutIcon,
  CheckCircleIcon,
  ClockCountdownIcon,
  InfoIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ProposalBreakdown } from '@/features/approvals'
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

  const metaParts = [
    !isPending ? AI_PROPOSAL_STATUS_LABELS[proposal.status] : null,
    proposal.estimatedImpactIdr > 0
      ? `Perkiraan dampak ${formatIdr(proposal.estimatedImpactIdr)}`
      : null
  ].filter(Boolean)

  return (
    <Card role="status" className="chat-surface-enter gap-0 pb-0">
      <CardHeader className="flex flex-row items-start gap-3 pb-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-icon-primary"
        >
          <InfoIcon weight="duotone" className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <CardTitle className="text-sm leading-snug">{proposal.title}</CardTitle>
          {metaParts.length > 0 && (
            <p className="text-xs text-muted-foreground">{metaParts.join(' · ')}</p>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pb-4 text-sm">
        <p className="leading-relaxed text-muted-foreground">{proposal.rationaleSummary}</p>
        <ProposalBreakdown
          item={{ ...proposal, customerName: null }}
          excludedIds={isBatch ? excludedIds : undefined}
          onToggleExclude={isBatch && isPending ? toggleExclude : undefined}
        />
        {isPending && (
          <Link
            href={routes.APPROVALS}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            <span>Ubah di Perlu Keputusan</span>
            <ArrowSquareOutIcon weight="duotone" className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </CardContent>
      {isPending && canApprove ? (
        <CardFooter className="grid grid-cols-2 gap-2 px-4 py-3">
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
            <CheckCircleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>{decide.isPending ? 'Menjalankan…' : isBatch ? 'Setujui Semua' : 'Setujui'}</span>
          </Button>
        </CardFooter>
      ) : (
        <CardFooter className="flex-wrap justify-end gap-2 px-4 py-3">
          <Link
            href={routes.APPROVALS}
            className={cn(buttonVariants({ variant: 'outline' }), 'max-w-full gap-1.5')}
          >
            <span className="truncate">Lihat Keputusan</span>
            <ArrowSquareOutIcon weight="duotone" className="shrink-0" aria-hidden="true" />
          </Link>
        </CardFooter>
      )}
    </Card>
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
    <Card role="status" className="chat-surface-enter gap-0 pb-0">
      <CardHeader className="flex flex-row items-start gap-3 pb-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
            activated ? 'bg-success/10 text-success' : 'bg-primary/10 text-icon-primary'
          )}
        >
          <ClockCountdownIcon weight="duotone" className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <CardTitle className="text-sm leading-snug">{suggestion.name}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {WORKFLOW_TRIGGER_LABELS[suggestion.triggerType]}
          </p>
        </div>
      </CardHeader>
      <CardContent className="pb-4 text-sm leading-relaxed text-muted-foreground">
        {suggestion.description || WORKFLOW_ACTION_LABELS[suggestion.actionType]}
      </CardContent>
      <CardFooter className="px-4 py-3">
        {activated ? (
          <Badge variant="secondary">Sudah aktif di Otomatis</Badge>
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
              <CheckCircleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>{create.isPending ? 'Mengaktifkan…' : 'Aktifkan Pengingat'}</span>
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  )
}
