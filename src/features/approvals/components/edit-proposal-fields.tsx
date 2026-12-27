'use client'

import { NumberStepperField } from '@/components/layout/number-stepper-field'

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
    <NumberStepperField
      id={id}
      name={id}
      label={label}
      min={1}
      placeholder="Isi angka…"
      error={error}
      value={value || null}
      onValueChange={(next) => onValueChange(Math.trunc(next ?? 0))}
    />
  )
}
