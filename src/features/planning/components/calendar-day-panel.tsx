import Link from 'next/link'
import { PlusIcon, TrashIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { combineImpactBps, dateKeyToLocalDate } from '@/shared/calendar-dates'
import { CALENDAR_CATEGORY_LABELS, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import type { CalendarEventItem, PurchasePlanItem } from '../types'

export const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
})

export function formatImpact(impactBps: number): string {
  return `${Math.round(impactBps / 100)}%`
}

function DayEventRow({
  event,
  showImpact,
  canManage,
  onDelete
}: {
  event: CalendarEventItem
  showImpact: boolean
  canManage: boolean
  onDelete: () => void
}) {
  return (
    <li className="flex items-start gap-2 border-t border-border py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="font-medium break-words text-foreground">{event.title}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          <Badge variant="secondary">{CALENDAR_CATEGORY_LABELS[event.eventCategory]}</Badge>
          {showImpact && (
            <span className="type-numeric">{formatImpact(event.impactWeightBps)}</span>
          )}
          {event.isRecurringMonthly && <span>Tiap bulan</span>}
        </div>
        {event.notes && (
          <p className="text-[13px] break-words text-muted-foreground">{event.notes}</p>
        )}
      </div>
      {canManage && event.workspaceId && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Hapus ${event.title}`}
          onClick={onDelete}
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      )}
    </li>
  )
}

function DayPurchases({ purchases }: { purchases: readonly PurchasePlanItem[] }) {
  const routes = useDashboardRoutes()
  return (
    <Alert variant="warning">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Beli paling lambat tanggal ini</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 flex flex-col gap-1 text-[13px] text-foreground">
          {purchases.map((item) => (
            <li key={item.productId} className="flex justify-between gap-2">
              <span className="min-w-0 break-words">{item.name}</span>
              <span className="type-numeric shrink-0">
                {formatNumberId(item.suggestedQty)} {PRODUCT_UNIT_LABELS[item.unit]}
              </span>
            </li>
          ))}
        </ul>
      </AlertDescription>
      <AlertAction>
        <Link href={routes.PLANNING} className={buttonVariants({ variant: 'outline' })}>
          Lihat di Perkiraan Ramai
        </Link>
      </AlertAction>
    </Alert>
  )
}

export function CalendarDayPanel({
  dateKey,
  events,
  purchases,
  statusMessage,
  canManage,
  onAdd,
  onDelete
}: {
  dateKey: string
  events: readonly CalendarEventItem[]
  purchases: readonly PurchasePlanItem[]
  statusMessage: string | null
  canManage: boolean
  onAdd: () => void
  onDelete: (event: CalendarEventItem) => void
}) {
  return (
    <Card className="p-4 text-sm">
      <CardContent className="flex flex-col gap-4 p-0">
        <h3 className="type-title text-foreground">
          {longDateFormatter.format(dateKeyToLocalDate(dateKey))}
        </h3>
        {purchases.length > 0 && <DayPurchases purchases={purchases} />}
        {events.length > 0 ? (
          <>
            <p className="flex flex-col gap-0.5">
              <span className="type-numeric text-2xl font-semibold text-foreground">
                {formatImpact(combineImpactBps(events))}
              </span>
              <span className="text-[13px] text-muted-foreground">
                Dampak ramai, hari biasa 100%
              </span>
            </p>
            <ul className="-mb-3 flex flex-col">
              {events.map((event) => (
                <DayEventRow
                  key={event.id}
                  event={event}
                  showImpact={events.length > 1}
                  canManage={canManage}
                  onDelete={() => onDelete(event)}
                />
              ))}
            </ul>
          </>
        ) : (
          <DataEmptyState
            title="Belum ada agenda"
            description={statusMessage ?? 'Belum ada agenda di tanggal ini.'}
            className="p-5"
          />
        )}
        {canManage && (
          <Button type="button" variant="outline" className="w-full" onClick={onAdd}>
            <PlusIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Tambah di tanggal ini</span>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
