'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button } from '@/components/ui/button'
import {
  extractServerErrorNotice,
  focusFirstInvalidField,
  getFirstFieldError
} from '@/features/auth/components/auth-form-errors'
import { AuthNoticeAlert, type AuthNoticeState } from '@/features/auth/components/auth-notice-alert'
import {
  RegisterConfirmField,
  RegisterPasswordField,
  TextFieldItem
} from '@/features/auth/components/register-fields'
import { useSignUpMutation } from '@/features/auth/hooks/use-auth'
import { usePlatformStatusQuery } from '@/lib/platform-status'
import { safeStorage } from '@/lib/safe-storage'
import { registerFormSchema } from '@/shared/auth-schemas'
import { getPublicEnv } from '@/shared/env'
import { ROUTES } from '@/shared/routes'

const PENDING_VERIFY_EMAIL_KEY = 'pending_verify_email'
const OTP_COOLDOWN_PREFIX = 'otp_cooldown:'

function RegisterFieldsForm({
  isSubmitting,
  onClearNotice,
  onSubmit
}: {
  isSubmitting: boolean
  onClearNotice: () => void
  onSubmit: (value: { name: string; email: string; password: string }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
    validators: { onChange: registerFormSchema, onSubmit: registerFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'register-name', errors: formApi.getFieldMeta('name')?.errors ?? [] },
        { id: 'register-email', errors: formApi.getFieldMeta('email')?.errors ?? [] },
        { id: 'register-password', errors: formApi.getFieldMeta('password')?.errors ?? [] },
        {
          id: 'register-confirm-password',
          errors: formApi.getFieldMeta('confirmPassword')?.errors ?? []
        }
      ])
    },
    onSubmit: async ({ value }) => {
      await onSubmit({ name: value.name, email: value.email, password: value.password })
    }
  })

  const showError = (meta: { isBlurred: boolean; errors: readonly unknown[] }) =>
    getFirstFieldError(meta.errors, meta.isBlurred || form.state.submissionAttempts > 0)

  return (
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
      <form.Field name="name">
        {(field) => (
          <TextFieldItem
            id="register-name"
            name="name"
            label="Nama lengkap"
            type="text"
            autoComplete="name"
            placeholder="Contoh: Budi Santoso…"
            value={field.state.value}
            error={showError(field.state.meta)}
            onChange={(v) => {
              onClearNotice()
              field.handleChange(v)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <form.Field name="email">
        {(field) => (
          <TextFieldItem
            id="register-email"
            name="email"
            label="Alamat email"
            type="email"
            autoComplete="username"
            placeholder="nama@gmail.com…"
            isIdentifier
            value={field.state.value}
            error={showError(field.state.meta)}
            onChange={(v) => {
              onClearNotice()
              field.handleChange(v)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <form.Field name="password">
        {(field) => (
          <RegisterPasswordField
            value={field.state.value}
            error={showError(field.state.meta)}
            onChange={(v) => {
              onClearNotice()
              field.handleChange(v)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <form.Field name="confirmPassword">
        {(field) => (
          <RegisterConfirmField
            value={field.state.value}
            password={form.state.values.password}
            error={showError(field.state.meta)}
            onChange={(v) => {
              onClearNotice()
              field.handleChange(v)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <Button type="submit" className="mt-1 w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Mendaftarkan akun…' : 'Daftar & kirim kode'}
      </Button>
    </form>
  )
}

export function RegisterForm() {
  const router = useRouter()
  const signUpMutation = useSignUpMutation()
  const statusQuery = usePlatformStatusQuery()
  const registrationClosed = statusQuery.data?.registrationEnabled === false
  const [notice, setNotice] = useState<AuthNoticeState | null>(null)
  const effectiveNotice: AuthNoticeState | null = registrationClosed
    ? {
        variant: 'warning',
        title: 'Pendaftaran sedang ditutup sementara',
        message: 'Pembuatan akun baru sedang dijeda oleh pengelola. Coba lagi beberapa saat lagi.'
      }
    : notice

  async function handleSubmit(value: { name: string; email: string; password: string }) {
    setNotice(null)
    const trimmedEmail = value.email.trim().toLowerCase()
    try {
      await signUpMutation.mutateAsync({
        name: value.name,
        email: trimmedEmail,
        password: value.password,
        callbackURL: `${window.location.origin}${ROUTES.LOGIN}?terverifikasi=1`
      })
    } catch (error) {
      const parsed = extractServerErrorNotice(error, { title: 'Pendaftaran belum berhasil' })
      if (
        parsed.code === 'USER_ALREADY_EXISTS' ||
        parsed.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
      ) {
        setNotice({
          ...parsed.notice,
          action: (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                safeStorage.set(PENDING_VERIFY_EMAIL_KEY, trimmedEmail, 'session')
                router.push(ROUTES.LOGIN)
              }}
            >
              Masuk atau verifikasi
            </Button>
          )
        })
        return
      }
      setNotice(parsed.notice)
      return
    }
    safeStorage.set(PENDING_VERIFY_EMAIL_KEY, trimmedEmail, 'session')
    safeStorage.set(
      `${OTP_COOLDOWN_PREFIX}${trimmedEmail}`,
      String(Date.now() + getPublicEnv().NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS * 1000),
      'session'
    )
    router.push(ROUTES.VERIFY_EMAIL)
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex flex-col gap-2 text-center">
          <h1 className="type-heading text-foreground">Buat akun Nadi Web</h1>
          <p className="type-body-sm text-muted-foreground">
            Sudah punya akun?{' '}
            <Link
              href={ROUTES.LOGIN}
              className="inline-flex min-h-9 items-center rounded-sm px-0.5 font-semibold text-foreground underline underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-icon-primary active:duration-75 active:scale-[0.97] active:opacity-75"
            >
              Masuk
            </Link>
          </p>
        </div>
        <AuthNoticeAlert notice={effectiveNotice} onDismiss={() => setNotice(null)} />
      </div>
      <RegisterFieldsForm
        isSubmitting={signUpMutation.isPending || registrationClosed}
        onClearNotice={() => setNotice(null)}
        onSubmit={handleSubmit}
      />
      <p className="text-center text-[13px] text-muted-foreground">
        Kami akan mengirim kode 6 angka ke email kamu untuk verifikasi.
      </p>
    </div>
  )
}
