'use client'

import { Label } from '@/components/ui/label'
import { useForm, useStore } from '@tanstack/react-form'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { APP_CONSTANTS } from '@/shared/constants'
import { changeAccountPasswordFormSchema } from '@/shared/ops-schemas'
import { useAccountMutations } from '../hooks/use-settings'
import { SettingsFormActions } from './settings-form-actions'
import { SettingsRow } from './settings-row'
import { SettingsTextField } from './settings-text-field'

function useAccountPasswordForm(
  onSubmit: (payload: {
    currentPassword: string
    newPassword: string
    revokeOtherSessions: boolean
  }) => Promise<void>
) {
  return useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
      revokeOtherSessions: true
    },
    validators: {
      onChange: changeAccountPasswordFormSchema,
      onSubmit: changeAccountPasswordFormSchema
    },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(
        PASSWORD_FIELDS.map(({ id, name }) => ({
          id,
          errors: formApi.getFieldMeta(name)?.errors ?? []
        }))
      ),
    onSubmit: async ({ value, formApi }) => {
      await onSubmit({
        currentPassword: value.currentPassword,
        newPassword: value.newPassword,
        revokeOtherSessions: value.revokeOtherSessions
      })
      formApi.reset()
    }
  })
}

const PASSWORD_FIELDS = [
  {
    name: 'currentPassword',
    id: 'acct-cur-pass',
    label: 'Kata sandi saat ini',
    autoComplete: 'current-password',
    placeholder: 'Masukkan kata sandi saat ini…'
  },
  {
    name: 'newPassword',
    id: 'acct-new-pass',
    label: 'Kata sandi baru',
    autoComplete: 'new-password',
    placeholder: `Minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter…`
  },
  {
    name: 'confirmPassword',
    id: 'acct-conf-pass',
    label: 'Ulangi kata sandi baru',
    autoComplete: 'new-password',
    placeholder: 'Ulangi kata sandi baru…'
  }
] as const

function PasswordFormFields({ form }: { form: ReturnType<typeof useAccountPasswordForm> }) {
  return (
    <CardContent className="flex flex-col gap-4">
      {PASSWORD_FIELDS.map((config) => (
        <form.Field key={config.name} name={config.name}>
          {(field) => (
            <SettingsTextField
              {...config}
              type="password"
              value={field.state.value}
              error={getFirstFieldError(
                field.state.meta.errors,
                field.state.meta.isBlurred || form.state.submissionAttempts > 0
              )}
              onBlur={field.handleBlur}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
      <form.Field name="revokeOtherSessions">
        {(field) => (
          <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
            <Checkbox
              checked={field.state.value}
              onCheckedChange={(next) => field.handleChange(Boolean(next))}
            />
            <span>Keluar otomatis dari semua perangkat lain setelah sandi diganti</span>
          </Label>
        )}
      </form.Field>
    </CardContent>
  )
}

export function AccountSecuritySection() {
  const { changePassword } = useAccountMutations()
  const form = useAccountPasswordForm(async (payload) => {
    await changePassword.mutateAsync(payload)
  })
  const dirty = useStore(form.store, (state) => !state.isDefaultValue)
  return (
    <SettingsRow
      title="Kata Sandi"
      description={`Gunakan minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter dan jangan pakai ulang sandi dari layanan lain.`}
    >
      <Card>
        <form
          method="POST"
          noValidate
          aria-label="Ganti kata sandi"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            form.handleSubmit().catch(() => undefined)
          }}
        >
          <PasswordFormFields form={form} />
          <SettingsFormActions
            dirty={dirty}
            pending={changePassword.isPending}
            label="Ganti Kata Sandi"
            onReset={() => form.reset()}
          />
        </form>
      </Card>
    </SettingsRow>
  )
}
