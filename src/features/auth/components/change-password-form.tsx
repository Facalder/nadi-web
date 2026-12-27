'use client'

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
import { PasswordField } from '@/features/auth/components/password-field'
import { PasswordStrengthMeter } from '@/features/auth/components/password-strength-meter'
import { useAuthMeQuery, useFirstPasswordMutation } from '@/features/auth/hooks/use-auth'
import { changeFirstPasswordFormSchema } from '@/shared/auth-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import { ROUTES } from '@/shared/routes'

function ChangePasswordFields({
  isPending,
  onClearNotice,
  onSubmit
}: {
  isPending: boolean
  onClearNotice: () => void
  onSubmit: (values: { currentPassword: string; newPassword: string }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validators: {
      onChange: changeFirstPasswordFormSchema,
      onSubmit: changeFirstPasswordFormSchema
    },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        {
          id: 'change-current-password',
          errors: formApi.getFieldMeta('currentPassword')?.errors ?? []
        },
        { id: 'change-new-password', errors: formApi.getFieldMeta('newPassword')?.errors ?? [] },
        {
          id: 'change-confirm-password',
          errors: formApi.getFieldMeta('confirmPassword')?.errors ?? []
        }
      ])
    },
    onSubmit: async ({ value }) => {
      await onSubmit({ currentPassword: value.currentPassword, newPassword: value.newPassword })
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
      <form.Field name="currentPassword">
        {(field) => (
          <PasswordField
            id="change-current-password"
            name="currentPassword"
            label="Kata sandi sementara"
            value={field.state.value}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi sementara…"
            enterKeyHint="next"
            error={showError(field.state.meta)}
            onChange={(v) => {
              onClearNotice()
              field.handleChange(v)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <form.Field name="newPassword">
        {(field) => (
          <div className="flex flex-col gap-2">
            <PasswordField
              id="change-new-password"
              name="newPassword"
              label="Kata sandi baru"
              value={field.state.value}
              autoComplete="new-password"
              placeholder={`Minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter…`}
              enterKeyHint="next"
              minLength={APP_CONSTANTS.MIN_PASSWORD_LENGTH}
              describedById="change-password-strength"
              error={showError(field.state.meta)}
              onChange={(v) => {
                onClearNotice()
                field.handleChange(v)
              }}
              onBlur={field.handleBlur}
            />
            <PasswordStrengthMeter id="change-password-strength" password={field.state.value} />
          </div>
        )}
      </form.Field>
      <form.Field name="confirmPassword">
        {(field) => (
          <PasswordField
            id="change-confirm-password"
            name="confirmPassword"
            label="Konfirmasi kata sandi baru"
            value={field.state.value}
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru…"
            enterKeyHint="done"
            error={showError(field.state.meta)}
            onChange={(v) => {
              onClearNotice()
              field.handleChange(v)
            }}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <Button type="submit" className="mt-1 w-full" disabled={isPending}>
        {isPending ? 'Menyimpan kata sandi…' : 'Simpan & masuk'}
      </Button>
    </form>
  )
}

export function ChangePasswordForm() {
  const router = useRouter()
  const meQuery = useAuthMeQuery(true)
  const changeMutation = useFirstPasswordMutation()
  const [notice, setNotice] = useState<AuthNoticeState | null>(null)
  const hasWorkspace =
    Boolean(meQuery.data?.activeWorkspace) || (meQuery.data?.workspaces.length ?? 0) > 0

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="type-heading text-foreground">Ganti kata sandi sementara</h1>
        <p className="type-body-sm text-muted-foreground">
          Demi keamanan, ganti kata sandi sementara dari pemilik dengan kata sandi pribadi kamu.
        </p>
      </div>
      <AuthNoticeAlert notice={notice} onDismiss={() => setNotice(null)} />
      <ChangePasswordFields
        isPending={changeMutation.isPending}
        onClearNotice={() => setNotice(null)}
        onSubmit={async (values) => {
          setNotice(null)
          try {
            await changeMutation.mutateAsync(values)
            router.replace(hasWorkspace ? ROUTES.DASHBOARD : ROUTES.ONBOARDING)
            router.refresh()
          } catch (error) {
            setNotice(
              extractServerErrorNotice(error, { title: 'Gagal mengganti kata sandi' }).notice
            )
          }
        }}
      />
    </div>
  )
}
