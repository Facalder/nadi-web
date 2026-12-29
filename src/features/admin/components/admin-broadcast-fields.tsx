'use client'

import { CalendarDotsIcon, FileTextIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { BROADCAST_KINDS } from '@/shared/broadcast-schemas'
import { formatNumberId } from '@/shared/format'
import type { BroadcastKind } from '../types'
import { BROADCAST_KIND_SHORT } from './broadcast-copy'

export function KindSelector({
  value,
  audience,
  hasSchedule,
  onChange,
  onFillTemplate
}: {
  value: BroadcastKind
  audience: Record<BroadcastKind, number>
  hasSchedule: boolean
  onChange: (next: BroadcastKind) => void
  onFillTemplate: () => void
}) {
  const recipientCount = audience[value]
  const usesSchedule = value === 'maintenance' && hasSchedule
  return (
    <Field>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLabel>Jenis kabar</FieldLabel>
        <Button type="button" variant="outline" onClick={onFillTemplate}>
          {usesSchedule ? (
            <CalendarDotsIcon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <FileTextIcon data-icon="inline-start" aria-hidden="true" />
          )}
          <span>{usesSchedule ? 'Isi dari Jadwal' : 'Pakai Contoh'}</span>
        </Button>
      </div>
      <ToggleGroup
        variant="outline"
        spacing={0}
        aria-label="Jenis kabar email"
        className="w-full flex-wrap"
        value={[value]}
        onValueChange={(values) => {
          const next = values[0] as BroadcastKind | undefined
          if (next) onChange(next)
        }}
      >
        {BROADCAST_KINDS.map((kind) => (
          <ToggleGroupItem key={kind} value={kind} className="min-w-0 flex-1 gap-1.5">
            <span className="truncate">{BROADCAST_KIND_SHORT[kind]}</span>
            <span className="type-numeric text-xs text-muted-foreground">
              {formatNumberId(audience[kind])}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <FieldDescription>
        Akan dikirim ke {formatNumberId(recipientCount)} pemilik toko aktif dengan email
        terverifikasi.
        {value === 'product_update' ? ' Pemilik yang mematikan kabar fitur tidak dihitung.' : ''}
      </FieldDescription>
    </Field>
  )
}

type TextFieldProps = {
  value: string
  error?: string
  onBlur: () => void
  onChange: (next: string) => void
}

export function SubjectField({ value, error, onBlur, onChange }: TextFieldProps) {
  return (
    <Field data-invalid={Boolean(error)}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="broadcast-subject">Judul email</FieldLabel>
        <span className="type-numeric text-xs text-muted-foreground">{value.length}/120</span>
      </div>
      <Input
        id="broadcast-subject"
        name="subject"
        autoComplete="off"
        maxLength={120}
        placeholder="Contoh: Jadwal pemeliharaan Selasa malam…"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'broadcast-subject-error' : undefined}
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <FieldError id="broadcast-subject-error">{error}</FieldError>}
    </Field>
  )
}

export function MessageField({ value, error, onBlur, onChange }: TextFieldProps) {
  return (
    <Field data-invalid={Boolean(error)}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="broadcast-message">Isi email</FieldLabel>
        <span className="type-numeric text-xs text-muted-foreground">
          {formatNumberId(value.length)}/3.000
        </span>
      </div>
      <Textarea
        id="broadcast-message"
        name="message"
        rows={7}
        autoComplete="off"
        maxLength={3000}
        placeholder="Tulis apa yang berubah, kapan, dan apa yang perlu dilakukan pemilik toko…"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'broadcast-message-error' : 'broadcast-message-hint'}
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldDescription id="broadcast-message-hint">
        Kosongkan satu baris untuk paragraf baru. Sapaan dan tombol Buka Nadi Web ditambahkan
        otomatis.
      </FieldDescription>
      {error && <FieldError id="broadcast-message-error">{error}</FieldError>}
    </Field>
  )
}
