'use client'

import { useStore } from '@tanstack/react-form'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import {
  SCAN_INTERVAL_MAX_MINUTES,
  SCAN_INTERVAL_MIN_MINUTES,
  type ScanIntervalUnit
} from '@/shared/enums'
import {
  formatScanIntervalLabel,
  resolveScanIntervalMinutes,
  type ScanSchedulePreset
} from '@/shared/scan-schedule'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import type { PolicyFormApi } from './policy-form-card'

const INTERVAL_OPTIONS: readonly { value: ScanSchedulePreset; label: string }[] = [
  { value: '360', label: 'Setiap 6 jam' },
  { value: '1440', label: 'Setiap hari (24 jam)' },
  { value: '4320', label: 'Setiap 3 hari' },
  { value: '10080', label: 'Seminggu sekali' },
  { value: 'custom', label: 'Atur sendiri' }
]

const UNIT_OPTIONS: readonly { value: ScanIntervalUnit; label: string }[] = [
  { value: 'minutes', label: 'Menit' },
  { value: 'hours', label: 'Jam' },
  { value: 'days', label: 'Hari' }
]

const UNIT_META: Record<
  ScanIntervalUnit,
  { placeholder: string; description: string; min: number; max: number }
> = {
  minutes: {
    placeholder: 'Contoh: 15…',
    description: 'Isi 5 sampai 43.200 menit.',
    min: 5,
    max: 43200
  },
  hours: { placeholder: 'Contoh: 12…', description: 'Isi 1 sampai 720 jam.', min: 1, max: 720 },
  days: { placeholder: 'Contoh: 5…', description: 'Isi 1 sampai 30 hari.', min: 1, max: 30 }
}

function CustomIntervalFields({
  form,
  canGovern,
  unit,
  resolvedMinutes,
  isCustomValid
}: {
  form: PolicyFormApi
  canGovern: boolean
  unit: ScanIntervalUnit
  resolvedMinutes: number | null
  isCustomValid: boolean
}) {
  const meta = UNIT_META[unit]
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 gap-4">
        <form.Field name="customIntervalValue">
          {(field) => (
            <NumberStepperField
              id="pol-customIntervalValue"
              name="customIntervalValue"
              label="Setiap"
              min={meta.min}
              max={meta.max}
              disabled={!canGovern}
              placeholder={meta.placeholder}
              description={meta.description}
              value={field.state.value.trim() === '' ? null : Number(field.state.value)}
              error={getFirstFieldError(
                field.state.meta.errors,
                field.state.meta.isBlurred || form.state.submissionAttempts > 0
              )}
              onBlur={field.handleBlur}
              onValueChange={(next) => field.handleChange(next === null ? '' : String(next))}
            />
          )}
        </form.Field>
        <form.Field name="customIntervalUnit">
          {(field) => (
            <Field>
              <FieldLabel>Satuan waktu</FieldLabel>
              <Select
                disabled={!canGovern}
                value={field.state.value}
                onValueChange={(value) => {
                  if (value) field.handleChange(value as ScanIntervalUnit)
                }}
              >
                <SelectTrigger aria-label="Satuan waktu" className="w-full">
                  <SelectValue>
                    {UNIT_OPTIONS.find((o) => o.value === field.state.value)?.label ??
                      field.state.value}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {UNIT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
      </div>
      {isCustomValid && resolvedMinutes !== null && (
        <FieldDescription>
          Asisten memeriksa toko {formatScanIntervalLabel(resolvedMinutes).toLowerCase()}.
        </FieldDescription>
      )}
    </div>
  )
}

export function PolicyScheduleFields({
  form,
  canGovern
}: {
  form: PolicyFormApi
  canGovern: boolean
}) {
  const { schedulePreset, customIntervalValue, customIntervalUnit } = useStore(
    form.store,
    (state) => ({
      schedulePreset: state.values.schedulePreset,
      customIntervalValue: state.values.customIntervalValue,
      customIntervalUnit: state.values.customIntervalUnit
    })
  )
  const resolvedMinutes = resolveScanIntervalMinutes(
    schedulePreset,
    customIntervalValue,
    customIntervalUnit
  )
  const isCustomValid =
    resolvedMinutes !== null &&
    resolvedMinutes >= SCAN_INTERVAL_MIN_MINUTES &&
    resolvedMinutes <= SCAN_INTERVAL_MAX_MINUTES

  return (
    <div className="flex flex-col gap-3">
      <form.Field name="schedulePreset">
        {(field) => (
          <Field>
            <FieldLabel>Jadwal pemeriksaan</FieldLabel>
            <Select
              disabled={!canGovern}
              value={field.state.value}
              onValueChange={(value) => {
                if (value) field.handleChange(value as ScanSchedulePreset)
              }}
            >
              <SelectTrigger aria-label="Jadwal pemeriksaan" className="w-full">
                <SelectValue>
                  {INTERVAL_OPTIONS.find((o) => o.value === field.state.value)?.label ??
                    field.state.value}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {INTERVAL_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      {schedulePreset === 'custom' && (
        <CustomIntervalFields
          form={form}
          canGovern={canGovern}
          unit={customIntervalUnit}
          resolvedMinutes={resolvedMinutes}
          isCustomValid={isCustomValid}
        />
      )}
    </div>
  )
}
