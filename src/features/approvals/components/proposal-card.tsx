'use client'

import { ArrowBendUpRightIcon, CheckIcon, PencilSimpleIcon, XIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { AI_ACTION_TYPE_LABELS, formatDateTimeId, formatIdr } from '@/shared/format'
import type { ProposalItem } from '../types'
import { ProposalBreakdown } from './proposal-breakdown'
import { editableKind } from './proposal-payload'

const CONFIDENCE_LABELS: Record<'high' | 'medium' | 'low', string> = {
  high: 'Keyakinan tinggi',
  medium: 'Keyakinan sedang',
  low: 'Keyakinan awal'
}

export function ProposalCard({
  item,
  canDecide,
  canEscalate,
  pending,
  onApprove,
  onReject,
  onEdit,
  onEscalate
}: {
  item: ProposalItem
  canDecide: boolean
  canEscalate?: boolean
  pending: boolean
  onApprove: (item: ProposalItem) => void
  onReject: (item: ProposalItem) => void
  onEdit: (item: ProposalItem) => void
  onEscalate?: (item: ProposalItem) => void
}) {
  const evidence = item.evidence
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{AI_ACTION_TYPE_LABELS[item.actionType]}</Badge>
            <Badge variant="secondary">Tier {item.riskTier}</Badge>
            {evidence && (
              <Badge variant="outline">
                {evidence.source === 'model' ? 'Model AI' : 'Aturan data'} ·{' '}
                {CONFIDENCE_LABELS[evidence.confidence]} ({evidence.dataDays} hari data)
              </Badge>
            )}
            {evidence?.adjustedFromEdits && (
              <Badge variant="secondary">
                Disesuaikan dari {evidence.adjustedFromEdits} koreksimu
              </Badge>
            )}
            {item.escalatedAt && <Badge variant="secondary">Diajukan manajer</Badge>}
          </div>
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
        {item.escalatedNote && (
          <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Catatan eskalasi: {item.escalatedNote}
          </p>
        )}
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
            {canEscalate && onEscalate && !item.escalatedAt && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => onEscalate(item)}
              >
                <ArrowBendUpRightIcon
                  weight="duotone"
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                <span>Ajukan ke Pemilik</span>
              </Button>
            )}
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
              <span>{pending ? 'Memproses…' : 'Setujui'}</span>
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Menunggu keputusan pemilik toko.</p>
        )}
      </CardFooter>
    </Card>
  )
}
