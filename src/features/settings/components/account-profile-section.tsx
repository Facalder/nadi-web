'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { useAuthMeQuery, type AuthUserDto } from '@/features/auth'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { accountProfileFormSchema } from '@/shared/ops-schemas'
import { useAccountMutations } from '../hooks/use-settings'
import { SettingsFormActions } from './settings-form-actions'
import { SettingsRow } from './settings-row'
import { SettingsTextField } from './settings-text-field'

function AccountProfileForm({ user }: { user: AuthUserDto }) {
  const { updateProfile } = useAccountMutations()
  const form = useForm({
    defaultValues: { name: user.name },
    validators: { onChange: accountProfileFormSchema, onSubmit: accountProfileFormSchema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField([
        { id: 'acct-name', errors: formApi.getFieldMeta('name')?.errors ?? [] }
      ]),
    onSubmit: async ({ value, formApi }) => {
      const name = value.name.trim()
      await updateProfile.mutateAsync(name)
      formApi.reset({ name })
    }
  })
  const dirty = useStore(form.store, (state) => !state.isDefaultValue)

  useEffect(() => {
    form.reset({ name: user.name })
  }, [form, user.name])

  return (
    <Card>
      <form
        method="POST"
        noValidate
        aria-label="Profil akun"
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          form.handleSubmit().catch(() => undefined)
        }}
      >
        <CardContent className="flex flex-col gap-4">
          <form.Field name="name">
            {(field) => (
              <SettingsTextField
                id="acct-name"
                name="name"
                label="Nama lengkap"
                autoComplete="name"
                placeholder="Masukkan nama lengkap…"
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
          <SettingsTextField
            id="acct-email"
            name="email"
            label="Email atau ID masuk"
            disabled
            autoComplete="email"
            placeholder="Email akun…"
            description="Dipakai untuk masuk dan belum bisa diganti dari sini."
            value={user.email}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={user.emailVerified ? 'default' : 'secondary'}>
              {user.emailVerified ? 'Email terverifikasi' : 'Email belum diverifikasi'}
            </Badge>
            <Badge variant="outline">
              {user.role === 'super_admin'
                ? 'Akun admin'
                : user.provisionedBy
                  ? 'Akun karyawan'
                  : 'Akun pemilik'}
            </Badge>
          </div>
        </CardContent>
        <SettingsFormActions
          dirty={dirty}
          pending={updateProfile.isPending}
          label="Simpan Profil"
          onReset={() => form.reset()}
        />
      </form>
    </Card>
  )
}

export function AccountProfileSection() {
  const user = useAuthMeQuery(true).data?.user
  if (!user) return <DataLoadingState rows={3} />
  return (
    <SettingsRow
      title="Profil"
      description={
        user.role === 'super_admin'
          ? 'Nama ini terlihat di catatan aktivitas. Pemberitahuan masalah dikirim ke email ini.'
          : 'Nama ini terlihat di shift kasir dan catatan aktivitas.'
      }
    >
      <AccountProfileForm user={user} />
    </SettingsRow>
  )
}
