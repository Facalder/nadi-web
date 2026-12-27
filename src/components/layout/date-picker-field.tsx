'use client'

import { useState, type ComponentProps } from 'react'
import { CalendarBlankIcon } from '@phosphor-icons/react'
import { id as localeId } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { dateKeyToLocalDate, localDateToDateKey } from '@/shared/calendar-dates'
import { formatDateId } from '@/shared/format'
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
        <CalendarBlankIcon aria-hidden="true" className="text-muted-foreground" />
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
