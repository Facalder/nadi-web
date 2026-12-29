'use client'

import { useState, type ComponentProps } from 'react'
import { CalendarBlankIcon } from '@phosphor-icons/react'
import { id as localeId } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { dateKeyToLocalDate, localDateToDateKey } from '@/shared/calendar-dates'
import { formatDateId, formatDateTimeId } from '@/shared/format'
import { cn } from 'cn'

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

export function parseDateKey(value: string): Date | undefined {
  if (!DATE_KEY_RE.test(value)) return undefined
  const date = dateKeyToLocalDate(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih tanggal…',
  disabled,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy
}: {
  id: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  disabled?: ComponentProps<typeof Calendar>['disabled']
  className?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = parseDateKey(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            id={id}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            className={cn(
              'w-full justify-between font-normal',
              !selected && 'text-muted-foreground',
              ariaInvalid && 'border-destructive',
              className
            )}
          />
        }
      >
        <span>{selected ? formatDateId(value) : placeholder}</span>
        <CalendarBlankIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto">
        <Calendar
          mode="single"
          locale={localeId}
          selected={selected}
          defaultMonth={selected}
          disabled={disabled}
          onSelect={(date) => {
            if (!date) return
            onChange(localDateToDateKey(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

export function DatePickerField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  disabled,
  className
}: {
  id: string
  label: string
  value: string
  onChange: (next: string) => void
  error?: string
  placeholder?: string
  disabled?: ComponentProps<typeof Calendar>['disabled']
  className?: string
}) {
  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <DatePicker
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}

function splitDateTimeValue(value: string): { dateKey: string; time: string } {
  const [dateKey = '', rawTime = ''] = value.split('T')
  return { dateKey, time: rawTime.slice(0, 5) }
}

function currentLocalTime(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}

export function DateTimePicker({
  id,
  name,
  value,
  onChange,
  placeholder = 'Pilih tanggal & jam…',
  disabled,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy
}: {
  id: string
  name: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  disabled?: ComponentProps<typeof Calendar>['disabled']
  className?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}) {
  const [open, setOpen] = useState(false)
  const { dateKey, time } = splitDateTimeValue(value)
  const selected = parseDateKey(dateKey)
  const parsedFull = value ? new Date(value) : null
  const displayLabel =
    parsedFull && !Number.isNaN(parsedFull.getTime()) ? formatDateTimeId(parsedFull) : placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            id={id}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            className={cn(
              'w-full justify-between font-normal',
              !selected && 'text-muted-foreground',
              ariaInvalid && 'border-destructive',
              className
            )}
          />
        }
      >
        <span className="truncate">{displayLabel}</span>
        <CalendarBlankIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-auto flex-col gap-3">
        <Calendar
          mode="single"
          locale={localeId}
          selected={selected}
          defaultMonth={selected}
          disabled={disabled}
          onSelect={(date) => {
            if (!date) return
            onChange(`${localDateToDateKey(date)}T${time || currentLocalTime()}`)
          }}
        />
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            <Label htmlFor={`${id}-time`} className="text-xs text-muted-foreground">
              Jam
            </Label>
            <Input
              id={`${id}-time`}
              name={`${name}Time`}
              type="time"
              autoComplete="off"
              placeholder="00:00…"
              value={time}
              onChange={(event) => {
                const nextTime = event.target.value
                if (!nextTime) return
                const targetDate = dateKey || localDateToDateKey(new Date())
                onChange(`${targetDate}T${nextTime}`)
              }}
              className="w-32"
            />
          </div>
          {value && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
            >
              Hapus
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
