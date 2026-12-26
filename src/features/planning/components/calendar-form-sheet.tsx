'use client'

import { useState } from 'react'
import { CalendarBlankIcon } from '@phosphor-icons/react'
import { Label } from '@/components/ui/label'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import { CALENDAR_EVENT_CATEGORIES } from '@/shared/enums'
import { CALENDAR_CATEGORY_LABELS, formatDateId } from '@/shared/format'
import { calendarEventFormSchema } from '@/shared/ops-schemas'
import type { CalendarEventPayload } from '../types'

function parseIsoDate(value: string): Date | undefined {
  const parts = value.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return undefined
  return new Date(parts[0], parts[1] - 1, parts[2])
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function EventDatePicker({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [open, setOpen] = useState(false)
  const selected = parseIsoDate(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            id="cal-date"
            className="w-full justify-between font-normal"
          />
        }
      >
        <span>{value ? formatDateId(value) : 'Pilih tanggal…'}</span>
        <CalendarBlankIcon aria-hidden="true" className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date) return
            onChange(toIsoDate(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

function useCalendarForm(
  initialDate: string,
  onSave: (payload: CalendarEventPayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: {
      eventDate: initialDate,
      title: '',
      eventCategory: 'local_event' as (typeof CALENDAR_EVENT_CATEGORIES)[number],
      impactWeightBps: 12000,
      isRecurringMonthly: false,
      notes: ''
    },
    validators: { onSubmit: calendarEventFormSchema },
    onSubmit: async ({ value, formApi }) => {
      await onSave({ ...value, notes: value.notes.trim() || null })
      formApi.reset()
      onClose()
    }
  })
}

function ImpactField({
  value,
  error,
  onChange
}: {
  value: number
  error?: string
  onChange: (value: number) => void
}) {
  return (
    <NumberStepperField
      id="cal-impact"
      name="impactWeightBps"
      label="Dampak ramai (%)"
      min={50}
      max={300}
      step={5}
      placeholder="120…"
      description="Hari biasa 100. Isi 150 kalau biasanya 1,5 kali lebih ramai, atau di bawah 100 kalau lebih sepi."
      error={error}
      value={Number.isNaN(value) ? null : value / 100}
      onValueChange={(next) => onChange(next === null ? Number.NaN : Math.round(next * 100))}
    />
  )
}

export function CalendarFormSheet({
  initialDate,
  open,
  onOpenChange,
  pending,
  onSave
}: {
  initialDate: string
  open: boolean
  onOpenChange: (open: boolean) => void
  pending: boolean
  onSave: (payload: CalendarEventPayload) => Promise<void>
}) {
  const form = useCalendarForm(initialDate, onSave, () => onOpenChange(false))

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Tambah agenda toko"
      description="Acara lokal atau tanggal penting yang memengaruhi ramainya toko."
      submitLabel="Simpan Agenda"
      pending={pending}
      form={form}
    >
      <form.Field name="title">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="cal-title">Nama agenda</FieldLabel>
              <Input
                id="cal-title"
                name="title"
                autoComplete="off"
                placeholder="Contoh: Bazar lingkungan RT…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="eventDate">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="cal-date">Tanggal</FieldLabel>
            <EventDatePicker
              value={field.state.value}
              onChange={(next) => field.handleChange(next)}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="eventCategory">
        {(field) => (
          <Field>
            <FieldLabel>Jenis agenda</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
            >
              <SelectTrigger aria-label="Jenis agenda" className="w-full">
                <SelectValue>{CALENDAR_CATEGORY_LABELS[field.state.value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CALENDAR_EVENT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CALENDAR_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      <form.Field name="impactWeightBps">
        {(field) => (
          <ImpactField
            value={field.state.value}
            error={getFirstFieldError(field.state.meta.errors, true)}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="isRecurringMonthly">
        {(field) => (
          <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
            <Checkbox
              checked={field.state.value}
              onCheckedChange={(c) => field.handleChange(Boolean(c))}
            />
            <span>Ulangi setiap bulan</span>
          </Label>
        )}
      </form.Field>
    </FormSheetFrame>
  )
}
