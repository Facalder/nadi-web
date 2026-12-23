'use client'

import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordField } from '@/features/auth/components/password-field'
import { PasswordStrengthMeter } from '@/features/auth/components/password-strength-meter'
import { APP_CONSTANTS } from '@/shared/constants'

export function TextFieldItem(props: {
  id: string
  name: string
  label: string
  type: 'text' | 'email'
  autoComplete: 'name' | 'username'
  placeholder: string
  value: string
  error?: string
  onChange: (next: string) => void
  onBlur: () => void
  isIdentifier?: boolean
}) {
  return (
    <Field data-invalid={props.error ? 'true' : undefined}>
      <FieldLabel htmlFor={props.id}>{props.label}</FieldLabel>
      <Input
        id={props.id}
        name={props.name}
        type={props.type}
        size="lg"
        autoComplete={props.autoComplete}
        autoCapitalize={props.isIdentifier ? 'none' : undefined}
        autoCorrect={props.isIdentifier ? 'off' : undefined}
        spellCheck={props.isIdentifier ? false : undefined}
        enterKeyHint="next"
        placeholder={props.placeholder}
        required
        value={props.value}
        aria-invalid={props.error ? 'true' : undefined}
        aria-describedby={props.error ? `${props.id}-error` : undefined}
        onChange={(event) => props.onChange(event.target.value)}
        onBlur={props.onBlur}
      />
      {props.error && (
        <FieldError id={`${props.id}-error`} className="ui-reveal-enter">
          {props.error}
        </FieldError>
      )}
    </Field>
  )
}

export function RegisterPasswordField({
  value,
  error,
  onChange,
  onBlur
}: {
  value: string
  error?: string
  onChange: (next: string) => void
  onBlur: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <PasswordField
        id="register-password"
        name="password"
        label="Kata sandi"
        value={value}
        autoComplete="new-password"
        placeholder={`Minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter…`}
        enterKeyHint="next"
        minLength={APP_CONSTANTS.MIN_PASSWORD_LENGTH}
        describedById="register-password-strength"
        preventCopy
        error={error}
        onChange={onChange}
        onBlur={onBlur}
      />
      <PasswordStrengthMeter id="register-password-strength" password={value} />
    </div>
  )
}

export function RegisterConfirmField({
  value,
  password,
  error,
  onChange,
  onBlur
}: {
  value: string
  password: string
  error?: string
  onChange: (next: string) => void
  onBlur: () => void
}) {
  const matched = !error && value.length >= APP_CONSTANTS.MIN_PASSWORD_LENGTH && value === password
  return (
    <div className="flex flex-col gap-1.5">
      <PasswordField
        id="register-confirm-password"
        name="confirmPassword"
        label="Konfirmasi kata sandi"
        value={value}
        autoComplete="new-password"
        placeholder="Ulangi kata sandi kamu…"
        enterKeyHint="done"
        preventCopy
        error={error}
        onChange={onChange}
        onBlur={onBlur}
      />
      {matched && (
        <p className="ui-reveal-enter text-[13px] font-medium text-emerald-800 dark:text-emerald-400">
          Kata sandi cocok.
        </p>
      )}
    </div>
  )
}
