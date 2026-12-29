'use client'

import { EyeIcon } from '@phosphor-icons/react'
import { DateTimePicker } from '@/components/layout/date-picker-field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatQuietWindowHint } from '@/shared/monitoring-format'
import {
  MAINTENANCE_MODES,
  SCHEDULED_MAINTENANCE_MODES,
  type AnnouncementTone,
  type MaintenanceMode,
  type ScheduledMaintenanceMode
} from '@/shared/platform-schemas'
import { useMonitoringTrendsQuery } from '../hooks/use-monitoring'

export type ControlsFormValues = {
  maintenanceMode: MaintenanceMode
  maintenanceMessage: string
  maintenanceEstimatedEndAt: string
  maintenanceScheduledStartAt: string
  maintenanceScheduledMode: ScheduledMaintenanceMode
  announcementEnabled: boolean
  announcementMessage: string
  announcementTone: AnnouncementTone
  announcementExpiresAt: string
  registrationEnabled: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string
  supportWhatsapp: string
  supportEmail: string
}

const MAINTENANCE_LABELS: Record<MaintenanceMode, string> = {
  normal: 'Normal (semua layanan berjalan)',
  read_only: 'Hanya baca (data tetap tampil, simpan ditahan)',
  full: 'Tutup total (tampilkan halaman pemeliharaan)'
}

const SCHEDULED_MODE_LABELS: Record<ScheduledMaintenanceMode, string> = {
  read_only: 'Hanya baca',
  full: 'Tutup total'
}

type MaintenanceFieldProps = {
  values: ControlsFormValues
  errors: Partial<Record<keyof ControlsFormValues, string>>
  onChange: <K extends keyof ControlsFormValues>(key: K, value: ControlsFormValues[K]) => void
  onPreview: () => void
}

function MaintenanceDetailFields({
  values,
  errors,
  onChange
}: Omit<MaintenanceFieldProps, 'onPreview'>) {
  return (
    <>
      <Field data-invalid={Boolean(errors.maintenanceMessage)}>
        <FieldLabel htmlFor="control-maintenance-message">Pesan untuk pengguna</FieldLabel>
        <Textarea
          id="control-maintenance-message"
          name="maintenanceMessage"
          rows={3}
          autoComplete="off"
          placeholder="Contoh: Kami sedang memperbarui sistem kasir selama 15 menit…"
          value={values.maintenanceMessage}
          onChange={(e) => onChange('maintenanceMessage', e.target.value)}
        />
        {errors.maintenanceMessage && <FieldError>{errors.maintenanceMessage}</FieldError>}
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors.maintenanceEstimatedEndAt)}>
          <FieldLabel htmlFor="control-estimated-end">Perkiraan selesai (opsional)</FieldLabel>
          <DateTimePicker
            id="control-estimated-end"
            name="maintenanceEstimatedEndAt"
            placeholder="Pilih tanggal & jam selesai…"
            aria-invalid={Boolean(errors.maintenanceEstimatedEndAt)}
            value={values.maintenanceEstimatedEndAt}
            onChange={(next) => onChange('maintenanceEstimatedEndAt', next)}
          />
          {errors.maintenanceEstimatedEndAt && (
            <FieldError>{errors.maintenanceEstimatedEndAt}</FieldError>
          )}
        </Field>

        {values.maintenanceScheduledStartAt && (
          <Field>
            <FieldLabel htmlFor="control-scheduled-mode">Tingkat saat jadwal mulai</FieldLabel>
            <Select
              value={values.maintenanceScheduledMode}
              onValueChange={(next) =>
                onChange('maintenanceScheduledMode', (next ?? 'full') as ScheduledMaintenanceMode)
              }
            >
              <SelectTrigger id="control-scheduled-mode" className="w-full">
                <SelectValue placeholder="Pilih tingkat…" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SCHEDULED_MAINTENANCE_MODES.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {SCHEDULED_MODE_LABELS[mode]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>
    </>
  )
}

export function MaintenanceControlCard({
  values,
  errors,
  onChange,
  onPreview
}: MaintenanceFieldProps) {
  const quietWindow = useMonitoringTrendsQuery(30).data?.quietMaintenanceWindow ?? null
  const quietHint = formatQuietWindowHint(quietWindow)
  const hasMaintenanceConfig =
    values.maintenanceMode !== 'normal' ||
    Boolean(values.maintenanceScheduledStartAt) ||
    Boolean(errors.maintenanceMessage) ||
    Boolean(errors.maintenanceEstimatedEndAt)

  return (
    <Card>
      <CardContent>
        <FieldGroup className="gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="control-maintenance-mode">Tingkat layanan saat ini</FieldLabel>
              <Select
                value={values.maintenanceMode}
                onValueChange={(next) =>
                  onChange('maintenanceMode', (next ?? 'normal') as MaintenanceMode)
                }
              >
                <SelectTrigger id="control-maintenance-mode" className="w-full">
                  <SelectValue placeholder="Pilih tingkat layanan…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {MAINTENANCE_MODES.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {MAINTENANCE_LABELS[mode]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field data-invalid={Boolean(errors.maintenanceScheduledStartAt)}>
              <FieldLabel htmlFor="control-scheduled-start">Mulai terjadwal (opsional)</FieldLabel>
              <DateTimePicker
                id="control-scheduled-start"
                name="maintenanceScheduledStartAt"
                placeholder="Pilih tanggal & jam mulai…"
                aria-invalid={Boolean(errors.maintenanceScheduledStartAt)}
                value={values.maintenanceScheduledStartAt}
                onChange={(next) => onChange('maintenanceScheduledStartAt', next)}
              />
              <FieldDescription>
                {quietHint ?? 'Hitung mundur tampil sebelum waktu mulai.'}
              </FieldDescription>
              {errors.maintenanceScheduledStartAt && (
                <FieldError>{errors.maintenanceScheduledStartAt}</FieldError>
              )}
            </Field>
          </div>

          {hasMaintenanceConfig && (
            <MaintenanceDetailFields values={values} errors={errors} onChange={onChange} />
          )}
        </FieldGroup>
      </CardContent>
      <CardFooter className="justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          Lihat tampilan yang akan diterima pengguna saat pemeliharaan.
        </span>
        <Button type="button" variant="outline" onClick={onPreview}>
          <EyeIcon data-icon="inline-start" aria-hidden="true" />
          <span>Pratinjau</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
