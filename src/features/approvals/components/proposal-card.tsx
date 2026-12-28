'use client'

import {
  ArrowBendUpRightIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  PencilSimpleIcon,
  XIcon
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Item } from '@/components/ui/item'
import { AI_ACTION_TYPE_LABELS, formatDateTimeId, formatIdr } from '@/shared/format'
import { cn } from 'cn'
import type { ProposalItem } from '../types'
import { ProposalBreakdown } from './proposal-breakdown'
import { editableKind } from './proposal-payload'

const RISK_LABELS = ['Dampak rendah', 'Dampak sedang', 'Dampak tinggi'] as const
const formatRiskLabel = (tier: number) => RISK_LABELS[Math.min(Math.max(tier, 1), 3) - 1]

const CONFIDENCE_META: Record<
  'high' | 'medium' | 'low',
  { label: string; filled: number; toneClass: string }
> = {
  high: { label: 'Keyakinan tinggi', filled: 3, toneClass: 'bg-success' },
  medium: { label: 'Keyakinan sedang', filled: 2, toneClass: 'bg-primary' },
  low: { label: 'Keyakinan awal', filled: 1, toneClass: 'bg-amber-500' }
}

function ConfidenceMeter({
  confidence,
  source,
  dataDays
}: {
  confidence: 'high' | 'medium' | 'low'
  source: 'model' | 'rule'
  dataDays: number
}) {
  const meta = CONFIDENCE_META[confidence]
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn(
              'h-1.5 w-3.5 rounded-full',
              step <= meta.filled ? meta.toneClass : 'bg-border'
            )}
          />
        ))}
      </span>
      <span className="font-medium text-foreground">{meta.label}</span>
      <span>
        · {source === 'model' ? 'Model AI' : 'Aturan data'} ({dataDays} hari data)
      </span>
    </div>
  )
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
  const metaParts = [
    AI_ACTION_TYPE_LABELS[item.actionType],
    formatRiskLabel(item.riskTier),
    evidence?.adjustedFromEdits ? `Disesuaikan dari ${evidence.adjustedFromEdits} koreksimu` : null,
    item.escalatedAt ? 'Diajukan manajer' : null
  ].filter(Boolean)

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 text-brand-accent"
            >
              <ClipboardTextIcon weight="duotone" className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <CardTitle className="text-lg">{item.title}</CardTitle>
              <p className="text-xs text-muted-foreground">{metaParts.join(' · ')}</p>
            </div>
          </div>
          {evidence && (
            <ConfidenceMeter
              confidence={evidence.confidence}
              source={evidence.source}
              dataDays={evidence.dataDays}
            />
          )}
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
        <p className="text-sm leading-relaxed text-foreground">{item.rationaleSummary}</p>
        {item.escalatedNote && (
          <Item variant="muted" size="sm" className="text-xs text-muted-foreground">
            Catatan eskalasi: {item.escalatedNote}
          </Item>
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
              <CheckCircleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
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
