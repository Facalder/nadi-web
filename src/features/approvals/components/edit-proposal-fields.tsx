'use client'

import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export function NumberField({
  id,
  label,
  value,
  error,
  onValueChange
}: {
  id: string
  label: string
  value: number
  error?: string
  onValueChange: (next: number) => void
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={id}
        type="number"
        inputMode="numeric"
        min={1}
        autoComplete="off"
        placeholder="Isi angka…"
        value={value || ''}
        onChange={(event) => onValueChange(Math.trunc(Number(event.target.value)))}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
