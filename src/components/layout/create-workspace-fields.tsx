'use client'

import { Label } from '@/components/ui/label'
import type { RefObject } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { BUSINESS_TYPES } from '@/shared/enums'
import { BUSINESS_TYPE_LABELS } from '@/shared/format'

export const WORKSPACE_TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta)' },
  { value: 'Asia/Makassar', label: 'WITA (Asia/Makassar)' },
  { value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura)' }
] as const

export const WORKSPACE_BUSINESS_OPTIONS = BUSINESS_TYPES.map((value) => ({
  value,
  label: BUSINESS_TYPE_LABELS[value]
}))

export function WorkspaceSelectField({
  label,
  value,
  disabled,
  options,
  onChange
}: {
  label: string
  value: string
  disabled: boolean
  options: ReadonlyArray<{ value: string; label: string }>
  onChange: (value: string) => void
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        disabled={disabled}
        items={options}
        value={value}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}

export function WorkspaceNameField({
  inputRef,
  value,
  error,
  disabled,
  onBlur,
  onChange
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  error: string | undefined
  disabled: boolean
  onBlur: () => void
  onChange: (value: string) => void
}) {
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor="create-ws-name">Nama toko</FieldLabel>
      <Input
        ref={inputRef}
        id="create-ws-name"
        name="workspaceName"
        type="text"
        autoComplete="organization"
        enterKeyHint="done"
        placeholder="Contoh: Kopi Sudut Senja…"
        required
        disabled={disabled}
        value={value}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? 'create-ws-name-error' : 'create-ws-name-desc'}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
      />
      <FieldDescription id="create-ws-name-desc">
        Nama ini akan tampil di struk belanja dan laporan harian.
      </FieldDescription>
      {error && <FieldError id="create-ws-name-error">{error}</FieldError>}
    </Field>
  )
}

export function BusinessTypeLabelField({
  id,
  value,
  error,
  disabled,
  onBlur,
  onChange
}: {
  id: string
  value: string
  error: string | undefined
  disabled?: boolean
  onBlur: () => void
  onChange: (value: string) => void
}) {
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor={id}>Jenis usaha kamu</FieldLabel>
      <Input
        id={id}
        name="businessTypeLabel"
        type="text"
        autoComplete="off"
        maxLength={40}
        placeholder="Contoh: Angkringan, kedai jamu…"
        disabled={disabled}
        value={value}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-error` : `${id}-desc`}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldDescription id={`${id}-desc`}>Tetap untuk usaha makanan atau minuman.</FieldDescription>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}

export function WorkspaceStarterOption({
  checked,
  disabled,
  onChange
}: {
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <Label
      htmlFor="create-ws-starter"
      className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-3.5 py-3 font-normal leading-snug inset-shadow-ui-surface transition-colors duration-150 hover:border-foreground/20"
    >
      <Checkbox
        id="create-ws-starter"
        name="seedStarter"
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
        className="mt-0.5"
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">Isi contoh menu awal</span>
        <span className="text-[13px] text-muted-foreground">
          Tambahkan contoh menu sesuai jenis usaha agar kasir langsung siap dicoba.
        </span>
      </span>
    </Label>
  )
}
