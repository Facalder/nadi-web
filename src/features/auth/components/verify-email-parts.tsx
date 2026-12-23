'use client'

import Link from 'next/link'
import { useEffect, type RefObject } from 'react'
import { useForm } from '@tanstack/react-form'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp'
import { getFirstFieldError } from '@/features/auth/components/auth-form-errors'
import { emailOnlyFormSchema } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'

export function VerifyHeader({
  email,
  editButtonRef,
  onEditEmail
}: {
  email: string
  editButtonRef: RefObject<HTMLButtonElement | null>
  onEditEmail: () => void
}) {
  return (
    <div className="flex flex-col gap-2 text-center">
      <h1 className="type-heading text-foreground">Cek kode di email kamu</h1>
      <p className="type-body-sm text-muted-foreground">
        {email ? (
          <>
            Masukkan 6 angka yang dikirim ke{' '}
            <span className="font-semibold text-foreground">{email}</span>.{' '}
            <button
              ref={editButtonRef}
              type="button"
              onClick={onEditEmail}
              className="inline-flex min-h-8 items-center rounded-sm px-0.5 font-semibold text-foreground underline underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-primary active:duration-75 active:scale-[0.97] active:opacity-75 dark:hover:text-[#7daeff]"
            >
              Ganti email
            </button>
          </>
        ) : (
          'Masukkan email kamu lalu ketik kode verifikasi 6 angka.'
        )}
      </p>
    </div>
  )
}

export function EmailChangeDrawer({
  open,
  value,
  saving = false,
  inputRef,
  onApply,
  onCancel
}: {
  open: boolean
  value: string
  saving?: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onApply: (email: string) => Promise<boolean>
  onCancel: () => void
}) {
  const form = useForm({
    defaultValues: { email: value },
    validators: { onBlur: emailOnlyFormSchema, onSubmit: emailOnlyFormSchema },
    onSubmitInvalid: () => {
      inputRef.current?.focus()
    },
    onSubmit: async ({ value: submitted }) => {
      await onApply(submitted.email.trim().toLowerCase())
    }
  })

  useEffect(() => {
    if (open) {
      form.reset({ email: value })
    }
  }, [form, open, value])

  return (
    <div
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
      inert={!open}
      className="group grid transition-[grid-template-rows,opacity,margin-top] duration-280 ease-[var(--ease-fluid)] data-[open=false]:mt-0 data-[open=false]:grid-rows-[0fr] data-[open=false]:opacity-0 data-[open=true]:mt-5 data-[open=true]:grid-rows-[1fr] data-[open=true]:opacity-100"
    >
      <div className="min-h-0 overflow-hidden">
        <form
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
          className="motion-safe-shift flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-transform duration-280 ease-[var(--ease-fluid)] group-data-[open=false]:-translate-y-1.5 group-data-[open=true]:translate-y-0"
        >
          <form.Field name="email">
            {(field) => {
              const error = getFirstFieldError(
                field.state.meta.errors,
                field.state.meta.isBlurred || form.state.submissionAttempts > 0
              )
              return (
                <Field data-invalid={error ? 'true' : undefined}>
                  <FieldLabel htmlFor="verify-email-input">Verifikasi alamat email lain</FieldLabel>
                  <Input
                    ref={inputRef}
                    id="verify-email-input"
                    name="email"
                    type="email"
                    size="lg"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    placeholder="nama@gmail.com…"
                    value={field.state.value}
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? 'verify-email-error' : 'verify-email-desc'}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                  />
                  <FieldDescription id="verify-email-desc">
                    Salah ketik saat daftar?{' '}
                    <Link
                      href={ROUTES.REGISTER}
                      className="inline-flex min-h-7 items-center rounded-sm font-semibold text-foreground underline underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-primary active:duration-75 active:scale-[0.97] active:opacity-75 dark:hover:text-[#7daeff]"
                    >
                      Daftar ulang
                    </Link>{' '}
                    memakai email yang benar.
                  </FieldDescription>
                  {error && (
                    <FieldError id="verify-email-error" className="ui-reveal-enter">
                      {error}
                    </FieldError>
                  )}
                </Field>
              )
            }}
          </form.Field>
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Mengirim…' : 'Kirim kode'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function OtpCodeField({
  code,
  error,
  inputRef,
  onChange,
  onPasteClick
}: {
  code: string
  error?: string
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (next: string) => void
  onPasteClick: () => void
}) {
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor="verify-otp">Kode 6 angka</FieldLabel>
        <Button type="button" variant="ghost" size="xs" onClick={onPasteClick}>
          Tempel kode
        </Button>
      </div>
      <InputOTP
        ref={inputRef}
        id="verify-otp"
        name="otp"
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        inputMode="numeric"
        autoComplete="one-time-code"
        containerClassName="justify-center"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? 'verify-otp-error' : undefined}
        value={code}
        onChange={onChange}
      >
        <InputOTPGroup>
          {[0, 1, 2].map((index) => (
            <InputOTPSlot
              key={index}
              index={index}
              className="size-10 text-base font-semibold sm:size-12 sm:text-lg"
            />
          ))}
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          {[3, 4, 5].map((index) => (
            <InputOTPSlot
              key={index}
              index={index}
              className="size-10 text-base font-semibold sm:size-12 sm:text-lg"
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {error && (
        <FieldError id="verify-otp-error" className="ui-reveal-enter text-center">
          {error}
        </FieldError>
      )}
    </Field>
  )
}

export function VerifyFooter({
  cooldown,
  resending = false,
  onResend
}: {
  cooldown: number
  resending?: boolean
  onResend: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center text-[13px] text-muted-foreground">
      <p>Belum masuk? Cek juga folder Spam atau Promosi.</p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={cooldown > 0 || resending}
        onClick={onResend}
      >
        {resending
          ? 'Mengirim ulang…'
          : cooldown > 0
            ? `Kirim ulang kode (${cooldown} dtk)`
            : 'Kirim ulang kode'}
      </Button>
      <Link
        href={ROUTES.LOGIN}
        className="inline-flex min-h-9 items-center rounded-sm px-1 font-semibold text-foreground underline underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-primary active:duration-75 active:scale-[0.97] active:opacity-75 dark:hover:text-[#7daeff]"
      >
        Kembali ke halaman masuk
      </Link>
    </div>
  )
}
