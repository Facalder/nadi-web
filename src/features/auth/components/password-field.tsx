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
  describedById?: string
  preventCopy?: boolean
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
  describedById,
  preventCopy = false,
  required = true,
  minLength,
  inputRef,
  onChange,
  onBlur,
  labelTrailing
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const descriptionId = description ? `${id}-desc` : undefined
  const capsLockId = capsLock ? `${id}-caps` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy =
    [describedById, descriptionId, capsLockId, errorId].filter(Boolean).join(' ') || undefined

  function syncCapsLock(event: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState('CapsLock'))
  }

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
          onKeyDown={syncCapsLock}
          onKeyUp={syncCapsLock}
          onBlur={() => {
            setCapsLock(false)
            onBlur()
          }}
          onCopy={preventCopy ? (event) => event.preventDefault() : undefined}
          onCut={preventCopy ? (event) => event.preventDefault() : undefined}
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
      {capsLock && (
        <p
          id={capsLockId}
          className="ui-reveal-enter text-[13px] font-medium text-amber-800 dark:text-amber-400"
        >
          Caps Lock sedang aktif.
        </p>
      )}
      {description && <FieldDescription id={descriptionId}>{description}</FieldDescription>}
      {error && (
        <FieldError id={errorId} className="ui-reveal-enter">
          {error}
        </FieldError>
      )}
    </Field>
  )
}
