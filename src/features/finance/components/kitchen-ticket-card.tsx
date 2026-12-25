'use client'

import { CheckIcon, ClockIcon, NoteIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ORDER_TYPE_LABELS } from '@/shared/format'
import { cn } from 'cn'
import type { TransactionItem } from '../types'
import { formatWaitDuration, getElapsedMinutes, getWaitUrgency } from './kitchen-helpers'

const NEXT_STAGE_MAP = {
  queued: { status: 'preparing' as const, label: 'Mulai Dibuat', variant: 'default' as const },
  preparing: { status: 'ready' as const, label: 'Tandai Siap', variant: 'default' as const },
  ready: { status: 'completed' as const, label: 'Selesai Diserahkan', variant: 'outline' as const }
} as const

function TicketLineButton(props: {
  line: TransactionItem['items'][number]
  checked: boolean
  onToggle: () => void
}) {
  const { line, checked, onToggle } = props
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onToggle}
      className={cn(
        'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors duration-150 ease-[var(--ease-spring)] hover:bg-accent/60 active:scale-[0.98] active:duration-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        checked && 'bg-accent/40 text-muted-foreground'
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded border border-border',
            checked && 'border-primary bg-primary text-primary-foreground'
          )}
        >
          {checked && <CheckIcon weight="bold" className="size-3" aria-hidden="true" />}
        </span>
        <span className={cn('truncate', checked && 'line-through')}>
          {line.productNameSnapshot}
        </span>
      </span>
      <span className="type-numeric shrink-0 font-semibold text-foreground">×{line.qty}</span>
    </button>
  )
}

export function KitchenTicketCard(props: {
  order: TransactionItem
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  isUpdating: boolean
  onToggleLine: (lineId: string) => void
  onAdvance: (txId: string, nextStatus: 'preparing' | 'ready' | 'completed') => void
}) {
  const { order, nowMs, checkedLineIds, isUpdating } = props
  const elapsedMinutes = getElapsedMinutes(order.transactedAt, nowMs)
  const urgency = order.fulfillmentStatus === 'ready' ? 'normal' : getWaitUrgency(elapsedMinutes)
  const nextStage =
    order.fulfillmentStatus in NEXT_STAGE_MAP
      ? NEXT_STAGE_MAP[order.fulfillmentStatus as keyof typeof NEXT_STAGE_MAP]
      : null
  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0)

  return (
    <article aria-label={`Pesanan ${order.receiptNo}`}>
      <Card
        className={cn(
          'bg-popover transition-colors duration-150 ease-[var(--ease-spring)]',
          urgency === 'critical' && 'border-destructive/50',
          urgency === 'warning' && 'border-amber-500/50'
        )}
      >
        <CardHeader className="flex flex-col gap-2 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="type-mono text-sm font-semibold text-foreground">
              {order.receiptNo}
            </CardTitle>
            <Badge
              variant={
                urgency === 'critical'
                  ? 'destructive'
                  : urgency === 'warning'
                    ? 'secondary'
                    : 'outline'
              }
              className="gap-1"
            >
              <ClockIcon aria-hidden="true" className="size-3.5" />
              <span className="type-numeric">
                {formatWaitDuration(elapsedMinutes)}
                {urgency === 'critical' ? ' · Terlambat' : ''}
              </span>
            </Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">{ORDER_TYPE_LABELS[order.orderType]}</Badge>
            <span className="type-numeric">{totalQty} porsi</span>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 pt-0">
          {order.notes && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-foreground">
              <NoteIcon
                weight="duotone"
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
              />
              <span>{order.notes}</span>
            </div>
          )}
          <ul className="flex flex-col gap-1.5">
            {order.items.map((line) => (
              <li key={line.id}>
                <TicketLineButton
                  line={line}
                  checked={checkedLineIds.has(line.id)}
                  onToggle={() => props.onToggleLine(line.id)}
                />
              </li>
            ))}
          </ul>
        </CardContent>

        {nextStage && (
          <CardFooter className="pt-3">
            <Button
              type="button"
              variant={nextStage.variant}
              disabled={isUpdating}
              onClick={() => props.onAdvance(order.id, nextStage.status)}
              className="w-full active:scale-[0.98] active:duration-75"
            >
              {isUpdating ? 'Memperbarui…' : nextStage.label}
            </Button>
          </CardFooter>
        )}
      </Card>
    </article>
  )
}
