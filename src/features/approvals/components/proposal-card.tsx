'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AI_ACTION_TYPE_LABELS,
  AI_PROPOSAL_STATUS_LABELS,
  formatDateTimeId,
  formatIdr
} from '@/shared/format'
import type { ProposalItem } from '../types'

function summarizePayload(
  payload: Record<string, unknown>
): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = []
  for (const [key, value] of Object.entries(payload)) {
    if (value === null || value === undefined || typeof value === 'object') continue
    const formatted =
      key.toLowerCase().includes('idr') ||
      key.toLowerCase().includes('price') ||
      key.toLowerCase().includes('amount')
        ? formatIdr(Number(value))
        : String(value)
    rows.push({ label: key.replaceAll('_', ' '), value: formatted })
    if (rows.length >= 4) break
  }
  return rows
}

export function ProposalCard({
  item,
  canApproveDraft,
  canApproveCritical,
  pending,
  onApprove,
  onReject,
  onPromote,
  onDismiss
}: {
  item: ProposalItem
  canApproveDraft: boolean
  canApproveCritical: boolean
  pending: boolean
  onApprove?: (item: ProposalItem) => void
  onReject?: (item: ProposalItem) => void
  onPromote?: (item: ProposalItem) => void
  onDismiss?: (item: ProposalItem) => void
}) {
  const details = summarizePayload(item.proposedPayload)

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={item.status === 'pending_approval' ? 'default' : 'secondary'}>
              {AI_PROPOSAL_STATUS_LABELS[item.status] ?? item.status}
            </Badge>
            <Badge variant="outline">
              {AI_ACTION_TYPE_LABELS[item.actionType] ?? item.actionType}
            </Badge>
          </div>
          <CardTitle className="text-lg">{item.title}</CardTitle>
        </div>
        {item.estimatedImpactIdr > 0 && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Perkiraan nilai</p>
            <p className="type-numeric font-heading text-base font-bold text-foreground">
              {formatIdr(item.estimatedImpactIdr)}
            </p>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="text-[15px] leading-relaxed text-foreground">{item.rationaleSummary}</p>
        {details.length > 0 && (
          <dl className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-popover p-4 sm:grid-cols-2">
            {details.map((row) => (
              <div key={row.label} className="flex flex-col gap-0.5">
                <dt className="text-xs capitalize text-muted-foreground">{row.label}</dt>
                <dd className="type-numeric text-sm font-medium text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="text-xs text-muted-foreground">
          Dibuat {formatDateTimeId(item.createdAt)}
          {item.expiresAt ? ` · Berlaku hingga ${formatDateTimeId(item.expiresAt)}` : ''}
        </p>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-end gap-2">
        {item.status === 'draft' && canApproveDraft && (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onDismiss?.(item)}
            >
              Lewati
            </Button>
            <Button type="button" disabled={pending} onClick={() => onPromote?.(item)}>
              Ajukan Izin
            </Button>
          </>
        )}
        {item.status === 'pending_approval' && canApproveCritical && (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onReject?.(item)}
            >
              Tolak
            </Button>
            <Button type="button" disabled={pending} onClick={() => onApprove?.(item)}>
              Setujui
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  )
}
