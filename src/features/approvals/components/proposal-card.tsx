'use client'

import { CheckIcon, PencilSimpleIcon, XIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AI_ACTION_TYPE_LABELS, formatDateTimeId, formatIdr } from '@/shared/format'
import type { ProposalItem } from '../types'
import { ProposalBreakdown } from './proposal-breakdown'
import { editableKind } from './proposal-payload'

export function ProposalCard({
  item,
  canDecide,
  pending,
  onApprove,
  onReject,
  onEdit
}: {
  item: ProposalItem
  canDecide: boolean
  pending: boolean
  onApprove: (item: ProposalItem) => void
  onReject: (item: ProposalItem) => void
  onEdit: (item: ProposalItem) => void
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <Badge variant="outline">{AI_ACTION_TYPE_LABELS[item.actionType]}</Badge>
          <CardTitle className="text-lg">{item.title}</CardTitle>
        </div>
        {item.estimatedImpactIdr > 0 && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="type-numeric font-heading text-base font-bold text-foreground">
              {formatIdr(item.estimatedImpactIdr)}
            </p>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="text-[15px] leading-relaxed text-foreground">{item.rationaleSummary}</p>
        <ProposalBreakdown item={item} />
        <p className="text-xs text-muted-foreground">
          Dibuat {formatDateTimeId(item.createdAt)}
          {item.expiresAt ? ` · Berlaku sampai ${formatDateTimeId(item.expiresAt)}` : ''}
        </p>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-end gap-2">
        {canDecide ? (
          <>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => onReject(item)}>
              <XIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Tolak</span>
            </Button>
            {editableKind(item) && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => onEdit(item)}
              >
                <PencilSimpleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
                <span>Ubah dulu</span>
              </Button>
            )}
            <Button type="button" disabled={pending} onClick={() => onApprove(item)}>
              <CheckIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Setujui</span>
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Menunggu keputusan pemilik toko.</p>
        )}
      </CardFooter>
    </Card>
  )
}
