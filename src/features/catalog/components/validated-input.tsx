'use client'

import type { ComponentProps } from 'react'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'

type ValidatedInputProps = ComponentProps<typeof Input> & {
  id: string
  name: string
  label: string
  placeholder: string
  errors: readonly unknown[]
}

export function ValidatedInput({
  id,
  name,
  label,
  placeholder,
  errors,
  autoComplete = 'off',
  ...props
}: ValidatedInputProps) {
  const err = getFirstFieldError(errors, true)
  return (
    <Field data-invalid={Boolean(err)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={Boolean(err)}
        aria-describedby={err ? `${id}-error` : undefined}
        {...props}
      />
      {err && <FieldError id={`${id}-error`}>{err}</FieldError>}
    </Field>
  )
}
