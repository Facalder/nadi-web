'use client'

import type { ChangeEvent, ComponentProps } from 'react'
import { cn } from 'cn'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { formatPhoneInput } from '@/shared/phone'
import { caretAfterFormat } from '@/shared/rupiah-input'

export type PhoneInputProps = Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange' | 'type' | 'name' | 'autoComplete' | 'placeholder'
> & {
  name: string
  placeholder: string
  value: string
  onValueChange: (next: string) => void
  autoComplete?: string
}

function nextPhoneCaret(raw: string, caret: number, formatted: string): number {
  const prefix = raw.slice(0, caret)
  if (prefix.includes('+') && prefix.replace(/\D/g, '').length === 0) {
    return formatted.startsWith('+') ? 1 : 0
  }
  return caretAfterFormat(raw, caret, formatted)
}

export function PhoneInput({
  name,
  placeholder,
  value,
  onValueChange,
  autoComplete = 'tel',
  className,
  ...props
}: PhoneInputProps) {
  const display = formatPhoneInput(value)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const raw = input.value
    const formatted = formatPhoneInput(raw)
    const caret = nextPhoneCaret(raw, input.selectionStart ?? raw.length, formatted)
    input.value = formatted
    input.setSelectionRange(caret, caret)
    onValueChange(formatted)
  }

  return (
    <Input
      {...props}
      type="tel"
      inputMode="tel"
      name={name}
      autoComplete={autoComplete}
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
      placeholder={placeholder}
      value={display}
      onChange={handleChange}
      className={cn('type-numeric', className)}
    />
  )
}

export function PhoneField({
  id,
  label,
  error,
  description,
  ...props
}: PhoneInputProps & {
  id: string
  label: string
  error?: string
  description?: string
}) {
  const describedBy = [error && `${id}-error`, description && `${id}-description`]
    .filter(Boolean)
    .join(' ')
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <PhoneInput
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
      />
      {description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
