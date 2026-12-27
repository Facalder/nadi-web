'use client'

import type { ComponentProps } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export function SettingsTextField({
  id,
  name,
  label,
  value,
  placeholder,
  description,
  error,
  multiline = false,
  autoComplete = 'off',
  onChange,
  ...props
}: {
  id: string
  name: string
  label: string
  value: string | number
  placeholder: string
  description?: string
  error?: string
  multiline?: boolean
  autoComplete?: string
  onBlur?: () => void
  onChange?: (value: string) => void
} & Pick<ComponentProps<'input'>, 'type' | 'inputMode' | 'disabled' | 'maxLength'>) {
  const describedBy = [error && `${id}-error`, description && `${id}-description`]
    .filter(Boolean)
    .join(' ')
  const shared = {
    id,
    value,
    disabled: props.disabled,
    maxLength: props.maxLength,
    onBlur: props.onBlur,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy || undefined
  }
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {multiline ? (
        <Textarea
          {...shared}
          name={name}
          autoComplete={autoComplete}
          placeholder={placeholder}
          onChange={(event) => onChange?.(event.target.value)}
        />
      ) : (
        <Input
          {...shared}
          name={name}
          type={props.type}
          inputMode={props.inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          onChange={(event) => onChange?.(event.target.value)}
        />
      )}
      {description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
