'use client'

import { useState, type RefObject } from 'react'
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

type PasswordFieldProps = {
  id: string
  name: string
  label: string
  value: string
  autoComplete: 'current-password' | 'new-password'
  placeholder: string
  enterKeyHint: 'next' | 'done'
  description?: string
  error?: string
  required?: boolean
  minLength?: number
  inputRef?: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onBlur: () => void
  labelTrailing?: React.ReactNode
}

export function PasswordField({
  id,
  name,
  label,
  value,
  autoComplete,
  placeholder,
  enterKeyHint,
  description,
  error,
  required = true,
  minLength,
  inputRef,
  onChange,
  onBlur,
  labelTrailing
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const descriptionId = description ? `${id}-desc` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {labelTrailing}
      </div>
      <InputGroup size="lg">
        <InputGroupInput
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          enterKeyHint={enterKeyHint}
          required={required}
          minLength={minLength}
          value={value}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            size="icon-sm"
            aria-pressed={visible}
            aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeSlashIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  )
}
