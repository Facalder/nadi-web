import type { ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { dateKeyToLocalDate } from '@/shared/calendar-dates'
import { CALENDAR_CATEGORY_LABELS } from '@/shared/format'
import type { CalendarEventItem } from '../types'
import { formatImpact, longDateFormatter } from './calendar-day-panel'

const OPEN_DELAY_MS = 150
const CLOSE_DELAY_MS = 120

export function CalendarEventPreview({
  dateKey,
  events,
  children
}: {
  dateKey: string
  events: readonly CalendarEventItem[]
  children: ReactElement
}) {
  return (
    <HoverCard>
      <HoverCardTrigger delay={OPEN_DELAY_MS} closeDelay={CLOSE_DELAY_MS} render={children} />
      <HoverCardContent
        side="right"
        align="start"
        className="w-80 cursor-default p-4 text-left"
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <p className="text-[13px] text-muted-foreground">
          {longDateFormatter.format(dateKeyToLocalDate(dateKey))}
        </p>
        <ul className="mt-2 flex max-h-64 flex-col divide-y divide-border overflow-y-auto">
          {events.map((event) => (
            <li key={event.id} className="flex flex-col gap-1.5 py-2 first:pt-0 last:pb-0">
              <p className="font-heading text-base font-semibold break-words text-foreground">
                {event.title}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                <Badge variant="secondary">{CALENDAR_CATEGORY_LABELS[event.eventCategory]}</Badge>
                <span className="type-numeric">
                  Dampak ramai {formatImpact(event.impactWeightBps)}
                </span>
                {event.isRecurringMonthly && <span>Tiap bulan</span>}
              </div>
              {event.notes && (
                <p className="text-[13px] break-words text-muted-foreground">{event.notes}</p>
              )}
            </li>
          ))}
        </ul>
      </HoverCardContent>
    </HoverCard>
  )
}
