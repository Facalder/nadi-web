import type { ReactNode } from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { DataErrorState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import {
  dateKeyToLocalDate,
  eventsOnDate,
  hasHolidayData,
  HOLIDAY_COVERAGE_NOTE,
  shiftMonthKey
} from '@/shared/calendar-dates'
import { useCalendarMonthQuery, usePurchasePlanQuery } from '../hooks/use-planning'
import type { CalendarEventItem } from '../types'
import { CalendarDayPanel } from './calendar-day-panel'
import { CalendarMonthGrid } from './calendar-month-grid'

const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })

function getStatusMessage(isPending: boolean, isError: boolean): string | null {
  if (isPending) return 'Memuat agenda…'
  if (isError) return 'Agenda belum bisa dimuat.'
  return null
}

export function CalendarMonthView({
  monthKey,
  selectedKey,
  todayKey,
  canManage,
  viewToggle,
  onMonthChange,
  onSelectDate,
  onAdd,
  onDelete
}: {
  monthKey: string
  selectedKey: string
  todayKey: string
  canManage: boolean
  viewToggle: ReactNode
  onMonthChange: (monthKey: string) => void
  onSelectDate: (dateKey: string) => void
  onAdd: (dateKey: string) => void
  onDelete: (event: CalendarEventItem) => void
}) {
  const query = useCalendarMonthQuery(monthKey)
  const events = query.data ?? []
  const statusMessage = getStatusMessage(query.isPending, query.isError)
  const purchases = usePurchasePlanQuery().data?.items ?? []

  function handleSelect(dateKey: string) {
    onSelectDate(dateKey)
    const isKnownEmpty = query.isSuccess && eventsOnDate(events, dateKey).length === 0
    if (canManage && isKnownEmpty) onAdd(dateKey)
  }

  return (
    <div className="@container/month flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 aria-live="polite" className="type-title min-w-40 text-foreground">
            {monthFormatter.format(dateKeyToLocalDate(`${monthKey}-01`))}
          </h2>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Bulan sebelumnya"
              onClick={() => onMonthChange(shiftMonthKey(monthKey, -1))}
            >
              <CaretLeftIcon aria-hidden="true" />
            </Button>
            <Button type="button" variant="outline" onClick={() => onSelectDate(todayKey)}>
              Hari ini
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Bulan berikutnya"
              onClick={() => onMonthChange(shiftMonthKey(monthKey, 1))}
            >
              <CaretRightIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
        {viewToggle}
      </div>

      {query.isError && <DataErrorState onRetry={() => void query.refetch()} />}

      <div className="grid items-start gap-4 @5xl/month:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-2">
          <CalendarMonthGrid
            events={events}
            buyDates={new Set(purchases.map((item) => item.orderByDate))}
            monthKey={monthKey}
            selectedKey={selectedKey}
            todayKey={todayKey}
            onMonthChange={onMonthChange}
            onSelectDate={handleSelect}
          />
          <p role="status" className="text-[13px] text-muted-foreground empty:-mt-2">
            {query.isPending && statusMessage}
            {query.isSuccess &&
              events.length === 0 &&
              (canManage
                ? 'Belum ada agenda bulan ini. Klik tanggal untuk menambah.'
                : 'Belum ada agenda bulan ini.')}
          </p>
          {!hasHolidayData(monthKey) && (
            <p className="text-[13px] text-muted-foreground">{HOLIDAY_COVERAGE_NOTE}</p>
          )}
        </div>
        <CalendarDayPanel
          dateKey={selectedKey}
          events={eventsOnDate(events, selectedKey)}
          purchases={purchases.filter((item) => item.orderByDate === selectedKey)}
          statusMessage={statusMessage}
          canManage={canManage}
          onAdd={() => onAdd(selectedKey)}
          onDelete={onDelete}
        />
      </div>
    </div>
  )
}
