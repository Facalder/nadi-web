'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ArrowUUpLeftIcon, CheckIcon, ClockIcon, NoteIcon, UserIcon } from '@phosphor-icons/react'
import { OrderLineDetails } from '@/components/layout/order-line-details'
import { ORDER_TYPE_LABELS } from '@/shared/format'
import { formatQueueNumber } from '@/shared/phone'
import { cn } from 'cn'
import {
  formatWaitDuration,
  getElapsedMinutes,
  getWaitUrgency,
  type WaitUrgency
} from '../hooks/kitchen-helpers'
import type { KitchenOrderItem, KitchenStageStatus } from '../types'

const NEXT_STAGE_MAP: Record<
  'queued' | 'preparing' | 'ready',
  { status: KitchenStageStatus; label: string; wholeLabel: string; variant: 'default' | 'outline' }
> = {
  queued: {
    status: 'preparing',
    label: 'Mulai Dibuat',
    wholeLabel: 'Mulai Seluruh Pesanan',
    variant: 'default'
  },
  preparing: {
    status: 'ready',
    label: 'Tandai Siap',
    wholeLabel: 'Tandai Seluruh Pesanan Siap',
    variant: 'default'
  },
  ready: {
    status: 'completed',
    label: 'Selesai Diserahkan',
    wholeLabel: 'Serahkan Seluruh Pesanan',
    variant: 'outline'
  }
}

const PREV_STAGE_MAP: Partial<Record<'queued' | 'preparing' | 'ready', KitchenStageStatus>> = {
  preparing: 'queued',
  ready: 'preparing'
}

function TicketLineButton(props: {
  line: KitchenOrderItem['items'][number]
  checked: boolean
  onToggle: () => void
}) {
  const { line, checked, onToggle } = props
  return (
    <Toggle
      pressed={checked}
      onPressedChange={onToggle}
      className={cn(
        'h-auto whitespace-normal font-normal flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-150 ease-[var(--ease-spring)] hover:bg-accent/60 active:scale-[0.98] active:duration-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        checked && 'aria-pressed:bg-accent/40 aria-pressed:text-muted-foreground',
        line.isOtherStation && 'text-muted-foreground'
      )}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-4.5 shrink-0 items-center justify-center rounded border border-border',
            checked && 'border-primary bg-primary text-primary-foreground'
          )}
        >
          {checked && <CheckIcon weight="bold" className="size-3" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className={cn('block font-medium break-words', checked && 'line-through')}>
            {line.productNameSnapshot}
          </span>
          <OrderLineDetails options={line.options} note={line.note} />
          {line.isOtherStation && <span className="block text-xs">Stasiun lain</span>}
        </span>
      </span>
      <span
        className={cn(
          'type-numeric shrink-0 text-base font-bold',
          line.isOtherStation ? 'text-muted-foreground' : 'text-foreground'
        )}
      >
        ×{line.qty}
      </span>
    </Toggle>
  )
}

function TicketCardHeader({
  order,
  queueLabel,
  elapsedMinutes,
  urgency,
  totalQty
}: {
  order: KitchenOrderItem
  queueLabel: string
  elapsedMinutes: number
  urgency: WaitUrgency
  totalQty: number
}) {
  return (
    <CardHeader className="flex flex-col gap-2 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <CardTitle className="type-mono text-lg font-bold text-foreground">
            {queueLabel}
          </CardTitle>
          <span className="type-mono text-xs text-muted-foreground">{order.receiptNo}</span>
        </div>
        <Badge
          variant={
            urgency === 'critical' ? 'destructive' : urgency === 'warning' ? 'secondary' : 'outline'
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
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {order.customerName && (
            <Badge variant="default" className="gap-1">
              <UserIcon aria-hidden="true" className="size-3" />
              <span>{order.customerName}</span>
            </Badge>
          )}
          {order.tableLabel && <Badge variant="secondary">Meja {order.tableLabel}</Badge>}
          <Badge variant="outline">{ORDER_TYPE_LABELS[order.orderType]}</Badge>
        </div>
        <span className="type-numeric font-medium text-muted-foreground">{totalQty} porsi</span>
      </div>
    </CardHeader>
  )
}

export function KitchenTicketCard(props: {
  order: KitchenOrderItem
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  isUpdating: boolean
  onToggleLine: (lineId: string) => void
  onChangeStage: (txId: string, nextStatus: KitchenStageStatus) => void
}) {
  const { order, nowMs, checkedLineIds, isUpdating } = props
  const elapsedMinutes = getElapsedMinutes(order.transactedAt, nowMs)
  const urgency = order.fulfillmentStatus === 'ready' ? 'normal' : getWaitUrgency(elapsedMinutes)
  const stageKey =
    order.fulfillmentStatus === 'queued' ||
    order.fulfillmentStatus === 'preparing' ||
    order.fulfillmentStatus === 'ready'
      ? order.fulfillmentStatus
      : null
  const nextStage = stageKey ? NEXT_STAGE_MAP[stageKey] : null
  const prevStage = stageKey ? PREV_STAGE_MAP[stageKey] : undefined
  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0)
  const hasOtherStation = order.items.some((item) => item.isOtherStation)
  const queueLabel = formatQueueNumber(order.queueNumber, order.receiptNo)

  return (
    <article aria-label={`Pesanan ${queueLabel}`} className="list-item-enter">
      <Card
        className={cn(
          urgency === 'critical' && 'border-destructive/60',
          urgency === 'warning' && 'border-amber-500/60'
        )}
      >
        <TicketCardHeader
          order={order}
          queueLabel={queueLabel}
          elapsedMinutes={elapsedMinutes}
          urgency={urgency}
          totalQty={totalQty}
        />

        <CardContent className="flex flex-col gap-3 pt-0">
          {order.notes && (
            <Alert variant="warning">
              <NoteIcon weight="duotone" aria-hidden="true" />
              <AlertDescription className="py-2 text-xs leading-relaxed font-medium text-foreground">
                {order.notes}
              </AlertDescription>
            </Alert>
          )}
          <ul className="flex flex-col gap-1">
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
          <CardFooter className="gap-2 pt-3">
            {prevStage && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={isUpdating}
                      aria-label={`Kembalikan pesanan ${queueLabel} ke tahap sebelumnya`}
                      onClick={() => props.onChangeStage(order.id, prevStage)}
                    />
                  }
                >
                  <ArrowUUpLeftIcon aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent>Kembalikan ke tahap sebelumnya</TooltipContent>
              </Tooltip>
            )}
            <Button
              type="button"
              variant={nextStage.variant}
              disabled={isUpdating}
              onClick={() => props.onChangeStage(order.id, nextStage.status)}
              className="h-auto min-h-9 flex-1 py-1.5 whitespace-normal"
            >
              {isUpdating
                ? 'Memperbarui…'
                : hasOtherStation
                  ? nextStage.wholeLabel
                  : nextStage.label}
            </Button>
          </CardFooter>
        )}
      </Card>
    </article>
  )
}
