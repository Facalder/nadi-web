'use client'

import { DateTimePicker } from '@/components/layout/date-picker-field'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldTitle
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ANNOUNCEMENT_TONES, type AnnouncementTone } from '@/shared/platform-schemas'
import type { ControlsFormValues } from './admin-maintenance-card'

const ANNOUNCEMENT_TONE_LABELS: Record<AnnouncementTone, string> = {
  info: 'Informasi',
  warning: 'Peringatan'
}

type CardProps = {
  values: ControlsFormValues
  errors: Partial<Record<keyof ControlsFormValues, string>>
  onChange: <K extends keyof ControlsFormValues>(key: K, value: ControlsFormValues[K]) => void
}

export function AnnouncementControlCard({ values, errors, onChange }: CardProps) {
  const showFields = values.announcementEnabled || Boolean(errors.announcementMessage)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aktifkan spanduk pengumuman</CardTitle>
        <CardDescription>
          {values.announcementEnabled
            ? 'Spanduk tampil di bagian atas dasbor semua toko.'
            : 'Nyalakan jika ingin menampilkan pesan singkat di dasbor toko.'}
        </CardDescription>
        <CardAction>
          <Switch
            id="control-announcement-enabled"
            aria-label="Aktifkan pengumuman global"
            checked={values.announcementEnabled}
            onCheckedChange={(checked) => onChange('announcementEnabled', checked)}
          />
        </CardAction>
      </CardHeader>

      {showFields && (
        <CardContent>
          <FieldGroup className="gap-5">
            <Field data-invalid={Boolean(errors.announcementMessage)}>
              <FieldLabel htmlFor="control-announcement-message">Isi pengumuman</FieldLabel>
              <Textarea
                id="control-announcement-message"
                name="announcementMessage"
                rows={2}
                autoComplete="off"
                placeholder="Contoh: Pembaruan laporan harian akan hadir besok pagi…"
                value={values.announcementMessage}
                onChange={(e) => onChange('announcementMessage', e.target.value)}
              />
              {errors.announcementMessage && <FieldError>{errors.announcementMessage}</FieldError>}
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="control-announcement-tone">Nada pesan</FieldLabel>
                <Select
                  value={values.announcementTone}
                  onValueChange={(next) =>
                    onChange('announcementTone', (next ?? 'info') as AnnouncementTone)
                  }
                >
                  <SelectTrigger id="control-announcement-tone" className="w-full">
                    <SelectValue placeholder="Pilih nada…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {ANNOUNCEMENT_TONES.map((tone) => (
                        <SelectItem key={tone} value={tone}>
                          {ANNOUNCEMENT_TONE_LABELS[tone]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="control-announcement-expires">
                  Batas tayang (opsional)
                </FieldLabel>
                <DateTimePicker
                  id="control-announcement-expires"
                  name="announcementExpiresAt"
                  placeholder="Pilih tanggal & jam selesai…"
                  value={values.announcementExpiresAt}
                  onChange={(next) => onChange('announcementExpiresAt', next)}
                />
              </Field>
            </div>
          </FieldGroup>
        </CardContent>
      )}
    </Card>
  )
}

export function AccessAndAiCard({ values, onChange }: Omit<CardProps, 'errors'>) {
  return (
    <Card>
      <CardContent>
        <FieldGroup className="gap-5">
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>Buka pendaftaran akun baru</FieldTitle>
              <FieldDescription>
                Matikan jika ingin menahan pendaftaran toko baru untuk sementara.
              </FieldDescription>
            </FieldContent>
            <Switch
              id="control-registration-enabled"
              aria-label="Buka pendaftaran akun baru"
              checked={values.registrationEnabled}
              onCheckedChange={(checked) => onChange('registrationEnabled', checked)}
            />
          </Field>

          <FieldSeparator />

          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>Jeda asisten AI untuk semua toko</FieldTitle>
              <FieldDescription>
                Menghentikan panggilan model AI sementara tanpa mematikan kasir dan stok.
              </FieldDescription>
            </FieldContent>
            <Switch
              id="control-ai-paused"
              aria-label="Jeda asisten AI untuk semua toko"
              checked={values.aiGlobalPaused}
              onCheckedChange={(checked) => onChange('aiGlobalPaused', checked)}
            />
          </Field>

          {values.aiGlobalPaused && (
            <Field>
              <FieldLabel htmlFor="control-ai-reason">Catatan jeda asisten (opsional)</FieldLabel>
              <Input
                id="control-ai-reason"
                name="aiGlobalPauseReason"
                autoComplete="off"
                placeholder="Contoh: Penyedia model sedang gangguan sementara…"
                value={values.aiGlobalPauseReason}
                onChange={(e) => onChange('aiGlobalPauseReason', e.target.value)}
              />
            </Field>
          )}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

export function SupportContactCard({ values, errors, onChange }: CardProps) {
  return (
    <Card>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.supportWhatsapp)}>
            <FieldLabel htmlFor="control-support-wa">Nomor WhatsApp</FieldLabel>
            <Input
              id="control-support-wa"
              name="supportWhatsapp"
              type="tel"
              autoComplete="tel"
              placeholder="Contoh: 081234567890…"
              value={values.supportWhatsapp}
              onChange={(e) => onChange('supportWhatsapp', e.target.value)}
            />
            {errors.supportWhatsapp && <FieldError>{errors.supportWhatsapp}</FieldError>}
          </Field>
          <Field data-invalid={Boolean(errors.supportEmail)}>
            <FieldLabel htmlFor="control-support-email">Email bantuan</FieldLabel>
            <Input
              id="control-support-email"
              name="supportEmail"
              type="email"
              autoComplete="email"
              spellCheck={false}
              placeholder="Contoh: bantuan@nadipos.id…"
              value={values.supportEmail}
              onChange={(e) => onChange('supportEmail', e.target.value)}
            />
            {errors.supportEmail && <FieldError>{errors.supportEmail}</FieldError>}
          </Field>
        </div>
      </CardContent>
    </Card>
  )
}
