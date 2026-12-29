'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  extractServerErrorNotice,
  focusFirstInvalidField,
  getFirstFieldError,
  resolvePostAuthDestination
} from '@/features/auth/components/auth-form-errors'
import { AuthNoticeAlert, type AuthNoticeState } from '@/features/auth/components/auth-notice-alert'
import { PasswordField } from '@/features/auth/components/password-field'
import { useSendVerificationOtpMutation, useSignInMutation } from '@/features/auth/hooks/use-auth'
import { loginFormSchema } from '@/shared/auth-schemas'
import { resolveWorkspaceRoleSlug, ROUTES } from '@/shared/routes'

function buildInitialNotice(
  verified?: boolean,
  reset?: boolean,
  sessionExpired?: boolean
): AuthNoticeState | null {
  if (sessionExpired) {
    return {
      variant: 'warning',
      title: 'Sesimu sudah berakhir',
      message: 'Silakan masuk lagi untuk melanjutkan pekerjaanmu.'
    }
  }
  if (verified) {
    return {
      variant: 'success',
      title: 'Email berhasil diaktifkan',
      message: 'Silakan masuk dengan email dan kata sandi kamu untuk mulai menyiapkan toko.'
    }
  }
  if (reset) {
    return {
      variant: 'success',
      title: 'Kata sandi diperbarui',
      message: 'Silakan masuk kembali menggunakan kata sandi baru kamu.'
    }
  }
  return null
}

function LoginFieldsForm({
  initialEmail,
  isPending,
  onClearNotice,
  onSubmit
}: {
  initialEmail?: string
  isPending: boolean
  onClearNotice: () => void
  onSubmit: (values: { email: string; password: string }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { email: initialEmail ?? '', password: '' },
    validators: { onChange: loginFormSchema, onSubmit: loginFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'login-email', errors: formApi.getFieldMeta('email')?.errors ?? [] },
        { id: 'login-password', errors: formApi.getFieldMeta('password')?.errors ?? [] }
      ])
    },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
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
      <form.Field name="email">
        {(field) => {
          const error = showError(field.state.meta)
          return (
            <Field data-invalid={error ? 'true' : undefined}>
              <FieldLabel htmlFor="login-email">Alamat email</FieldLabel>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                placeholder="nama@gmail.com…"
                required
                value={field.state.value}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? 'login-email-error' : undefined}
                onChange={(event) => {
                  onClearNotice()
                  field.handleChange(event.target.value)
                }}
                onBlur={field.handleBlur}
              />
              {error && (
                <FieldError id="login-email-error" className="ui-reveal-enter">
                  {error}
                </FieldError>
              )}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="password">
        {(field) => (
          <PasswordField
            id="login-password"
            name="password"
            label="Kata sandi"
            value={field.state.value}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi…"
            enterKeyHint="done"
            error={showError(field.state.meta)}
            labelTrailing={
              <Link
                href={ROUTES.FORGOT_PASSWORD}
                className="inline-flex min-h-9 items-center rounded-sm text-xs font-medium text-muted-foreground underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-foreground hover:underline active:duration-75 active:scale-[0.97] active:opacity-75"
              >
                Lupa kata sandi?
              </Link>
            }
            onChange={(next) => {
              onClearNotice()
              field.handleChange(next)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <Button type="submit" className="mt-1 w-full" disabled={isPending}>
        {isPending ? 'Memeriksa akun…' : 'Masuk'}
      </Button>
    </form>
  )
}

export function LoginForm({
  initialEmail,
  verified,
  reset,
  sessionExpired,
  nextPath
}: {
  initialEmail?: string
  verified?: boolean
  reset?: boolean
  sessionExpired?: boolean
  nextPath?: string
}) {
  const router = useRouter()
  const signInMutation = useSignInMutation()
  const sendOtpMutation = useSendVerificationOtpMutation()
  const [notice, setNotice] = useState<AuthNoticeState | null>(() =>
    buildInitialNotice(verified, reset, sessionExpired)
  )

  async function handleVerifyRedirect(email: string) {
    const trimmed = email.trim()
    try {
      await sendOtpMutation.mutateAsync({ email: trimmed, type: 'email-verification' })
      router.push(`${ROUTES.VERIFY_EMAIL}?${new URLSearchParams({ email: trimmed }).toString()}`)
    } catch (error) {
      setNotice(extractServerErrorNotice(error, { title: 'Gagal mengirim kode verifikasi' }).notice)
    }
  }

  async function handleSubmit(values: { email: string; password: string }) {
    setNotice(null)
    try {
      const me = await signInMutation.mutateAsync(values)
      const target = resolvePostAuthDestination({
        mustChangePassword: me.user.mustChangePassword,
        hasWorkspace: Boolean(me.activeWorkspace) || me.workspaces.length > 0,
        role: me.user.role,
        provisionedBy: me.user.provisionedBy,
        nextPath,
        workspace: me.activeWorkspace
          ? {
              roleSlug: resolveWorkspaceRoleSlug(me.activeWorkspace),
              permissions: me.activeWorkspace.effectivePermissions
            }
          : undefined
      })
      router.replace(target)
      router.refresh()
    } catch (error) {
      const parsed = extractServerErrorNotice(error, { title: 'Gagal masuk' })
      if (parsed.code !== 'EMAIL_NOT_VERIFIED') {
        setNotice(parsed.notice)
        return
      }
      setNotice({
        variant: 'warning',
        title: 'Email belum diaktifkan',
        message: 'Masukkan kode 6 angka dari email kamu sebelum masuk ke toko.',
        action: (
          <Button
            type="button"
            disabled={sendOtpMutation.isPending}
            onClick={() => void handleVerifyRedirect(values.email)}
          >
            {sendOtpMutation.isPending ? 'Mengirim kode…' : 'Kirim kode & verifikasi'}
          </Button>
        )
      })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-col gap-2 text-center">
          <h1 className="type-heading text-foreground">Selamat datang kembali</h1>
          <p className="type-body-sm text-muted-foreground">
            Baru di Nadi Web?{' '}
            <Link
              href={ROUTES.REGISTER}
              className="inline-flex min-h-9 items-center rounded-sm px-0.5 font-semibold text-foreground underline underline-offset-4 transition-[color,transform,opacity] duration-150 hover:text-icon-primary active:duration-75 active:scale-[0.97] active:opacity-75"
            >
              Daftar
            </Link>
          </p>
        </div>
        <AuthNoticeAlert notice={notice} onDismiss={() => setNotice(null)} />
      </div>
      <LoginFieldsForm
        initialEmail={initialEmail}
        isPending={signInMutation.isPending}
        onClearNotice={() => setNotice(null)}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
