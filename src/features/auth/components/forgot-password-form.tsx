'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  extractServerErrorNotice,
  focusFirstInvalidField,
  getFirstFieldError
} from '@/features/auth/components/auth-form-errors'
import { AuthNoticeAlert, type AuthNoticeState } from '@/features/auth/components/auth-notice-alert'
import { useRequestPasswordResetMutation } from '@/features/auth/hooks/use-auth'
import { forgotPasswordFormSchema } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'

export function ForgotPasswordForm() {
  const resetMutation = useRequestPasswordResetMutation()
  const [notice, setNotice] = useState<AuthNoticeState | null>(null)

  const form = useForm({
    defaultValues: { email: '' },
    validators: { onBlur: forgotPasswordFormSchema, onSubmit: forgotPasswordFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'forgot-email', errors: formApi.getFieldMeta('email')?.errors ?? [] }
      ])
    },
    onSubmit: async ({ value }) => {
      setNotice(null)
      const trimmed = value.email.trim()
      try {
        await resetMutation.mutateAsync({
          email: trimmed,
          redirectTo: `${window.location.origin}${ROUTES.RESET_PASSWORD}`
        })
        setNotice({
          variant: 'success',
          title: 'Permintaan tautan dikirim',
          message: `Jika ${trimmed} terdaftar di Nadi Web, tautan atur ulang kata sandi telah dikirim (berlaku 4 jam). Cek juga folder Spam atau Promosi.`
        })
      } catch (error) {
        setNotice(extractServerErrorNotice(error, { title: 'Gagal mengirim tautan' }).notice)
      }
    }
  })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-col gap-2 text-center">
          <h1 className="type-heading text-foreground">Atur ulang kata sandi</h1>
          <p className="type-body-sm text-muted-foreground">
            Masukkan email akun kamu untuk menerima tautan pemulihan.
          </p>
        </div>

        <AuthNoticeAlert notice={notice} onDismiss={() => setNotice(null)} />
      </div>

      <form
        method="POST"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
        className="flex flex-col gap-4"
      >
        <form.Field name="email">
          {(field) => {
            const error = getFirstFieldError(
              field.state.meta.errors,
              field.state.meta.isBlurred || form.state.submissionAttempts > 0
            )
            return (
              <Field data-invalid={error ? 'true' : undefined}>
                <FieldLabel htmlFor="forgot-email">Alamat email</FieldLabel>
                <Input
                  id="forgot-email"
                  name="email"
                  type="email"
                  size="lg"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  placeholder="nama@gmail.com…"
                  required
                  value={field.state.value}
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? 'forgot-email-error' : undefined}
                  onChange={(event) => {
                    setNotice(null)
                    field.handleChange(event.target.value)
                  }}
                  onBlur={field.handleBlur}
                />
                {error && (
                  <FieldError id="forgot-email-error" className="ui-reveal-enter">
                    {error}
                  </FieldError>
                )}
              </Field>
            )
          }}
        </form.Field>

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={resetMutation.isPending}>
          {resetMutation.isPending ? 'Mengirim tautan…' : 'Kirim tautan pemulihan'}
        </Button>
      </form>

      <p className="type-body-sm text-center">
        <Link
          href={ROUTES.LOGIN}
          className="inline-flex min-h-9 items-center rounded-sm px-1 font-semibold text-foreground underline underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-primary active:duration-75 active:scale-[0.97] active:opacity-75 dark:hover:text-[#7daeff]"
        >
          Kembali ke halaman masuk
        </Link>
      </p>
    </div>
  )
}
