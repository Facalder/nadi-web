'use client'

import type { ComponentProps, Ref } from 'react'
import { cn } from 'cn'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput
} from '@/components/ui/number-field'

export type NumberStepperInputProps = {
  id?: string
  name: string
  placeholder: string
  value: number | null
  onValueChange: (next: number | null) => void
  min?: number
  max?: number
  step?: number
  smallStep?: number
  largeStep?: number
  disabled?: boolean
  readOnly?: boolean
  autoComplete?: string
  enterKeyHint?: ComponentProps<'input'>['enterKeyHint']
  inputRef?: Ref<HTMLInputElement>
  format?: Intl.NumberFormatOptions
  onBlur?: () => void
  className?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  'aria-label'?: string
}

export function NumberStepperInput({
  id,
  name,
  placeholder,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  smallStep,
  largeStep,
  disabled,
  readOnly,
  autoComplete = 'off',
  enterKeyHint,
  inputRef,
  format,
  onBlur,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'aria-label': ariaLabel
}: NumberStepperInputProps) {
  return (
    <NumberField
      id={id}
      name={name}
      value={value}
      min={min}
      max={max}
      step={step}
      smallStep={smallStep}
      largeStep={largeStep}
      disabled={disabled}
      readOnly={readOnly}
      locale="id-ID"
      format={format}
      inputRef={inputRef}
      onValueChange={(next) => onValueChange(next)}
      className={cn(className)}
    >
      <NumberFieldGroup>
        <NumberFieldInput
          autoComplete={autoComplete}
          enterKeyHint={enterKeyHint}
          placeholder={placeholder}
          onBlur={onBlur}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
        />
        <NumberFieldDecrement />
        <NumberFieldIncrement />
      </NumberFieldGroup>
    </NumberField>
  )
}

export function NumberStepperField({
  id,
  label,
  error,
  description,
  ...props
}: NumberStepperInputProps & {
  id: string
  label: string
  error?: string
  description?: string
}) {
  const describedBy = [description && `${id}-description`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ')
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NumberStepperInput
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
