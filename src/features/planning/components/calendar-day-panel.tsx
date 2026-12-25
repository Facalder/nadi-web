import { TrashIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { combineImpactBps, dateKeyToLocalDate } from '@/shared/calendar-dates'
import { CALENDAR_CATEGORY_LABELS } from '@/shared/format'
import type { CalendarEventItem } from '../types'

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
})

function formatImpact(impactBps: number): string {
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
          size="icon-sm"
          aria-label={`Hapus ${event.title}`}
          onClick={onDelete}
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      )}
    </li>
  )
}

export function CalendarDayPanel({
  dateKey,
  events,
  statusMessage,
  canManage,
  onAdd,
  onDelete
}: {
  dateKey: string
  events: readonly CalendarEventItem[]
  statusMessage: string | null
  canManage: boolean
  onAdd: () => void
  onDelete: (event: CalendarEventItem) => void
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-popover p-4 text-sm">
      <h3 className="type-title text-foreground">
        {longDateFormatter.format(dateKeyToLocalDate(dateKey))}
      </h3>
      {events.length > 0 ? (
        <>
          <p className="flex flex-col gap-0.5">
            <span className="type-numeric text-2xl font-semibold text-foreground">
              {formatImpact(combineImpactBps(events))}
            </span>
            <span className="text-[13px] text-muted-foreground">Dampak ramai, hari biasa 100%</span>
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
        <p className="text-muted-foreground">
          {statusMessage ?? 'Belum ada agenda di tanggal ini.'}
        </p>
      )}
      {canManage && (
        <Button type="button" variant="outline" className="w-full" onClick={onAdd}>
          Tambah di tanggal ini
        </Button>
      )}
    </div>
  )
}
