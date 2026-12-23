'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  extractServerErrorNotice,
  focusFirstInvalidField,
  getFirstFieldError
} from '@/features/auth/components/auth-form-errors'
import { AuthNoticeAlert, type AuthNoticeState } from '@/features/auth/components/auth-notice-alert'
import { PasswordField } from '@/features/auth/components/password-field'
import { PasswordStrengthMeter } from '@/features/auth/components/password-strength-meter'
import { useResetPasswordMutation } from '@/features/auth/hooks/use-auth'
import { resetPasswordFormSchema } from '@/shared/auth-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

function ResetPasswordFields({
  token,
  isPending,
  onClearNotice,
  onSubmit
}: {
  token: string
  isPending: boolean
  onClearNotice: () => void
  onSubmit: (password: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { password: '', confirmPassword: '' },
    validators: { onBlur: resetPasswordFormSchema, onSubmit: resetPasswordFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'reset-password', errors: formApi.getFieldMeta('password')?.errors ?? [] },
        {
          id: 'reset-confirm-password',
          errors: formApi.getFieldMeta('confirmPassword')?.errors ?? []
        }
      ])
    },
    onSubmit: async ({ value }) => {
      if (!token) return
      await onSubmit(value.password)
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
      <form.Field name="password">
        {(field) => (
          <div className="flex flex-col gap-2">
            <PasswordField
              id="reset-password"
              name="password"
              label="Kata sandi baru"
              value={field.state.value}
              autoComplete="new-password"
              placeholder={`Minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter…`}
              enterKeyHint="next"
              minLength={APP_CONSTANTS.MIN_PASSWORD_LENGTH}
              describedById="reset-password-strength"
              error={showError(field.state.meta)}
              onChange={(next) => {
                onClearNotice()
                field.handleChange(next)
              }}
              onBlur={field.handleBlur}
            />
            <PasswordStrengthMeter id="reset-password-strength" password={field.state.value} />
          </div>
        )}
      </form.Field>
      <form.Field name="confirmPassword">
        {(field) => (
          <PasswordField
            id="reset-confirm-password"
            name="confirmPassword"
            label="Konfirmasi kata sandi baru"
            value={field.state.value}
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru…"
            enterKeyHint="done"
            error={showError(field.state.meta)}
            onChange={(next) => {
              onClearNotice()
              field.handleChange(next)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <Button type="submit" size="lg" className="mt-1 w-full" disabled={isPending}>
        {isPending ? 'Menyimpan kata sandi…' : 'Simpan kata sandi baru'}
      </Button>
    </form>
  )
}

export function ResetPasswordForm({
  token,
  invalidTokenError
}: {
  token?: string
  invalidTokenError?: boolean
}) {
  const router = useRouter()
  const resetMutation = useResetPasswordMutation()
  const [notice, setNotice] = useState<AuthNoticeState | null>(() =>
    invalidTokenError || !token
      ? {
          variant: 'destructive',
          title: 'Tautan tidak berlaku',
          message:
            'Tautan atur ulang sudah kedaluwarsa atau tidak lengkap. Silakan minta tautan baru.'
        }
      : null
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="type-heading text-foreground">Buat kata sandi baru</h1>
        <p className="type-body-sm text-muted-foreground">
          Gunakan minimal {APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter agar akun toko tetap aman.
        </p>
      </div>
      <AuthNoticeAlert notice={notice} />
      {token && !invalidTokenError ? (
        <ResetPasswordFields
          token={token}
          isPending={resetMutation.isPending}
          onClearNotice={() => setNotice(null)}
          onSubmit={async (newPassword) => {
            setNotice(null)
            try {
              await resetMutation.mutateAsync({ token, newPassword })
              router.replace(`${ROUTES.LOGIN}?reset=1`)
            } catch (error) {
              setNotice(
                extractServerErrorNotice(error, { title: 'Gagal memperbarui kata sandi' }).notice
              )
            }
          }}
        />
      ) : (
        <Link
          href={ROUTES.FORGOT_PASSWORD}
          className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'w-full')}
        >
          Minta tautan baru
        </Link>
      )}
      <p className="type-body-sm text-center">
        <Link
          href={ROUTES.LOGIN}
          className="font-semibold text-foreground underline underline-offset-4 hover:text-primary dark:hover:text-[#7daeff]"
        >
          Kembali ke halaman masuk
        </Link>
      </p>
    </div>
  )
}
