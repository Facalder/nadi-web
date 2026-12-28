'use client'

import { Button } from '@/components/ui/button'
import { createContext, useContext, useEffect, useRef, type ComponentProps } from 'react'
import type { DayButton } from 'react-day-picker'
import { id as indonesianLocale } from 'react-day-picker/locale/id'
import { cn } from 'cn'
import { Calendar } from '@/components/ui/calendar'
import {
  combineImpactBps,
  dateKeyToLocalDate,
  eventsOnDate,
  localDateToDateKey
} from '@/shared/calendar-dates'
import type { CalendarEventItem } from '../types'
import { CalendarEventPreview } from './calendar-event-preview'

const MAX_VISIBLE_EVENTS = 2

const MonthEventsContext = createContext<{
  events: readonly CalendarEventItem[]
  buyDates: ReadonlySet<string>
}>({ events: [], buyDates: new Set() })

const MONTH_CLASS_NAMES = {
  root: 'w-full',
  months: 'w-full',
  month: 'w-full',
  month_caption: 'sr-only',
  month_grid: 'block w-full [&>thead]:block',
  weekdays: 'grid grid-cols-7',
  weekday:
    'px-1 py-2 text-center text-[13px] font-medium text-muted-foreground last:text-destructive @2xl/month:px-2.5 @2xl/month:text-left',
  weeks:
    'block [&>tr:last-child>td:first-child]:rounded-bl-[calc(var(--radius-xl)-1px)] [&>tr:last-child>td:first-child_button]:rounded-bl-[calc(var(--radius-xl)-1px)] [&>tr:last-child>td:last-child]:rounded-br-[calc(var(--radius-xl)-1px)] [&>tr:last-child>td:last-child_button]:rounded-br-[calc(var(--radius-xl)-1px)]',
  week: 'grid grid-cols-7',
  day: 'min-w-0 border-t border-border not-first:border-l',
  outside: 'bg-muted/50'
}

function formatWeekday(date: Date): string {
  return date.toLocaleDateString('id-ID', { weekday: 'short' })
}

function MonthDayButton({
  day,
  modifiers,
  className,
  children,
  'aria-label': dateLabel,
  ...props
}: ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null)
  const dateKey = localDateToDateKey(day.date)
  const month = useContext(MonthEventsContext)
  const events = eventsOnDate(month.events, dateKey)
  const needsBuy = month.buyDates.has(dateKey)
  const isHoliday = events.some((event) => event.eventCategory === 'national_holiday')
  const isRedDate = isHoliday || (day.date.getDay() === 0 && !day.outside)
  const impactBps = combineImpactBps(events)
  const impactLabel = `${Math.round(impactBps / 100)}%`
  const hiddenCount = events.length - MAX_VISIBLE_EVENTS
  const eventLabel = `, ${events.length} agenda: ${events.map((event) => event.title).join(', ')}. Dampak ramai ${impactLabel}`
  const buttonLabel = `${dateLabel}${events.length > 0 ? eventLabel : ''}${needsBuy ? '. Batas beli stok' : ''}`

  useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <Button
      variant="ghost"
      ref={ref}
      {...props}
      aria-label={buttonLabel}
      className={cn(
        'h-auto shrink justify-start rounded-none border-0 font-normal whitespace-normal',
        'flex size-full min-h-13 flex-col items-center gap-1 p-1.5 text-left transition-colors duration-150 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset active:duration-75 @2xl/month:min-h-30 @2xl/month:items-stretch',
        modifiers.selected &&
          'bg-primary/[0.07] ring-1 ring-primary ring-inset hover:bg-primary/[0.1] dark:bg-primary/20',
        className
      )}
    >
      <span className="flex items-center justify-between gap-1">
        <span
          className={cn(
            'type-numeric grid size-6 place-items-center rounded-full text-sm font-medium',
            day.outside && 'text-muted-foreground',
            isRedDate && 'text-destructive',
            modifiers.today && 'bg-primary text-primary-foreground'
          )}
        >
          {children}
        </span>
        {events.length > 0 && (
          <span
            className={cn(
              'type-numeric hidden pr-1 text-[13px] font-medium text-muted-foreground @2xl/month:inline',
              impactBps >= 12000 && 'text-amber-700 dark:text-amber-300'
            )}
          >
            {impactLabel}
          </span>
        )}
      </span>
      {events.length > 0 && (
        <span
          className={cn(
            'size-1.5 rounded-full @2xl/month:hidden',
            isHoliday ? 'bg-destructive' : 'bg-primary'
          )}
        />
      )}
      {needsBuy && (
        <>
          <span className="size-1.5 rounded-full bg-amber-600 @2xl/month:hidden dark:bg-amber-400" />
          <span className="hidden truncate rounded-sm bg-amber-500/15 px-1.5 py-0.5 text-[13px] font-medium text-amber-800 @2xl/month:block dark:text-amber-300">
            Beli stok
          </span>
        </>
      )}
      {events.slice(0, MAX_VISIBLE_EVENTS).map((event) => (
        <CalendarEventPreview key={event.id} dateKey={dateKey} events={[event]}>
          <span
            className={cn(
              'hidden truncate rounded-sm px-1.5 py-0.5 text-[13px] @2xl/month:block',
              event.eventCategory === 'national_holiday'
                ? 'bg-destructive/[0.08] text-destructive dark:bg-destructive/15'
                : 'bg-foreground/[0.06] text-foreground'
            )}
          >
            {event.title}
          </span>
        </CalendarEventPreview>
      ))}
      {hiddenCount > 0 && (
        <CalendarEventPreview dateKey={dateKey} events={events.slice(MAX_VISIBLE_EVENTS)}>
          <span className="hidden px-1.5 text-[13px] text-muted-foreground @2xl/month:block">
            +{hiddenCount} lagi
          </span>
        </CalendarEventPreview>
      )}
    </Button>
  )
}

export function CalendarMonthGrid({
  events,
  buyDates,
  monthKey,
  selectedKey,
  todayKey,
  onMonthChange,
  onSelectDate
}: {
  events: readonly CalendarEventItem[]
  buyDates: ReadonlySet<string>
  monthKey: string
  selectedKey: string
  todayKey: string
  onMonthChange: (monthKey: string) => void
  onSelectDate: (dateKey: string) => void
}) {
  return (
    <MonthEventsContext.Provider value={{ events, buyDates }}>
      <Calendar
        mode="single"
        required
        hideNavigation
        locale={indonesianLocale}
        month={dateKeyToLocalDate(`${monthKey}-01`)}
        onMonthChange={(date) => onMonthChange(localDateToDateKey(date).slice(0, 7))}
        selected={dateKeyToLocalDate(selectedKey)}
        onSelect={(date) => onSelectDate(localDateToDateKey(date))}
        today={dateKeyToLocalDate(todayKey)}
        formatters={{ formatWeekdayName: formatWeekday }}
        classNames={MONTH_CLASS_NAMES}
        components={{ DayButton: MonthDayButton }}
        className="overflow-hidden rounded-xl p-0 shadow-none"
      />
    </MonthEventsContext.Provider>
  )
}
