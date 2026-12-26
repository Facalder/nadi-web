'use client'

import type { ChangeEvent, ComponentProps } from 'react'
import { useState } from 'react'
import { cn } from 'cn'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'
import { caretAfterFormat, formatRupiahDigits, parseRupiahText } from '@/shared/rupiah-input'

export type RupiahInputProps = Omit<
  ComponentProps<typeof InputGroupInput>,
  'value' | 'onChange' | 'type' | 'size' | 'name' | 'autoComplete' | 'placeholder'
> & {
  name: string
  placeholder: string
  value: number | null
  onValueChange: (next: number | null) => void
  autoComplete?: string
  groupSize?: 'sm' | 'default' | 'lg'
}

export function RupiahInput({
  name,
  placeholder,
  value,
  onValueChange,
  autoComplete = 'off',
  groupSize = 'default',
  className,
  ...props
}: RupiahInputProps) {
  const [cleared, setCleared] = useState(false)
  const display = cleared && !value ? '' : formatRupiahDigits(value)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const parsed = parseRupiahText(input.value)
    const formatted = formatRupiahDigits(parsed)
    const caret = caretAfterFormat(input.value, input.selectionStart ?? 0, formatted)
    input.value = formatted
    input.setSelectionRange(caret, caret)
    setCleared(parsed === null)
    onValueChange(parsed)
  }

  return (
    <InputGroup size={groupSize}>
      <InputGroupAddon>
        <InputGroupText>Rp</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        {...props}
        type="text"
        inputMode="numeric"
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={display}
        onChange={handleChange}
        className={cn('type-numeric', className)}
      />
    </InputGroup>
  )
}

export function RupiahField({
  id,
  label,
  error,
  description,
  ...props
}: RupiahInputProps & {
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
      <RupiahInput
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
