'use client'

import { useState, type ReactNode } from 'react'
import { CalendarBlankIcon, XIcon } from '@phosphor-icons/react'
import type { DateRange } from 'react-day-picker'
import { id as localeId } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { dateKeyToLocalDate, localDateToDateKey } from '@/shared/calendar-dates'
import { formatPeriodRange } from '@/shared/chart-insights'

export type FilterChip = { key: string; label: string; color?: string; onRemove: () => void }
type KeyRange = { from: string; to: string }

function DateRangeField({
  custom,
  maxDays,
  today,
  onApply
}: {
  custom: KeyRange | null
  maxDays: number
  today: string
  onApply: (range: KeyRange) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange | undefined>()
  const todayDate = dateKeyToLocalDate(today)

  function changeOpen(next: boolean) {
    if (next) {
      setDraft(
        custom
          ? { from: dateKeyToLocalDate(custom.from), to: dateKeyToLocalDate(custom.to) }
          : undefined
      )
    }
    setOpen(next)
  }

  function apply() {
    if (!draft?.from) return
    onApply({
      from: localDateToDateKey(draft.from),
      to: localDateToDateKey(draft.to ?? draft.from)
    })
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger render={<Button type="button" variant={custom ? 'secondary' : 'outline'} />}>
        <CalendarBlankIcon aria-hidden="true" data-icon="inline-start" />
        <span>{custom ? formatPeriodRange(custom.from, custom.to) : 'Pilih tanggal'}</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto">
        <Calendar
          mode="range"
          locale={localeId}
          selected={draft}
          onSelect={setDraft}
          defaultMonth={draft?.from ?? todayDate}
          disabled={{ after: todayDate }}
          max={maxDays - 1}
        />
        <p className="px-1 text-xs text-muted-foreground">Maksimal {maxDays} hari.</p>
        <Button type="button" disabled={!draft?.from} onClick={apply}>
          Terapkan
        </Button>
      </PopoverContent>
    </Popover>
  )
}

export function ChartFilterBar({
  presets,
  activePreset,
  onPreset,
  custom,
  onRange,
  maxDays,
  today,
  chips,
  onClearAll,
  children
}: {
  presets: ReadonlyArray<{ value: string; label: string }>
  activePreset: string | null
  onPreset: (value: string) => void
  custom: KeyRange | null
  onRange: (range: KeyRange) => void
  maxDays: number
  today: string
  chips: FilterChip[]
  onClearAll: () => void
  children?: ReactNode
}) {
  return (
    <div role="group" aria-label="Filter grafik" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-label="Rentang waktu"
          value={activePreset ? [activePreset] : []}
          onValueChange={(values) => {
            const next = values[0] as string | undefined
            if (next) onPreset(next)
          }}
        >
          {presets.map((preset) => (
            <ToggleGroupItem key={preset.value} value={preset.value}>
              {preset.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <DateRangeField custom={custom} maxDays={maxDays} today={today} onApply={onRange} />
        {children}
      </div>
      {chips.length ? (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <Button
              key={chip.key}
              type="button"
              variant="secondary"
              className="gap-1.5"
              aria-label={`Hapus filter ${chip.label}`}
              onClick={chip.onRemove}
            >
              {chip.color ? (
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-[3px]"
                  style={{ background: chip.color }}
                />
              ) : null}
              <span>{chip.label}</span>
              <XIcon aria-hidden="true" />
            </Button>
          ))}
          <Button type="button" variant="ghost" onClick={onClearAll}>
            Hapus semua filter
          </Button>
        </div>
      ) : null}
    </div>
  )
}
