'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import {
  BusinessTypeLabelField,
  WORKSPACE_BUSINESS_OPTIONS,
  WORKSPACE_TIMEZONES,
  WorkspaceSelectField
} from '@/components/layout/create-workspace-fields'
import { PhoneField } from '@/components/layout/phone-input'
import { Card, CardContent } from '@/components/ui/card'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { workspaceProfileFormSchema } from '@/shared/ops-schemas'
import { useSettingsMutations } from '../hooks/use-settings'
import type { WorkspaceProfile, WorkspaceProfileFormValues } from '../types'
import { SettingsFormActions } from './settings-form-actions'
import { SettingsRow } from './settings-row'
import { SettingsTextField } from './settings-text-field'
import { WorkspaceRateField } from './workspace-rate-field'

const formatRate = (bps: number) => String(bps / 100).replace('.', ',')

function toFormValues(profile: WorkspaceProfile): WorkspaceProfileFormValues {
  return {
    name: profile.name,
    businessType: profile.businessType,
    businessTypeLabel: profile.businessTypeLabel ?? '',
    timezone: profile.timezone,
    address: profile.address ?? '',
    phone: profile.phone ?? '',
    receiptFooter: profile.receiptFooter ?? '',
    taxRateBps: formatRate(profile.taxRateBps),
    serviceRateBps: formatRate(profile.serviceRateBps)
  }
}

const TEXT_FIELD_NAMES = [
  'name',
  'businessTypeLabel',
  'address',
  'phone',
  'receiptFooter',
  'taxRateBps',
  'serviceRateBps'
] as const

function useWorkspaceForm(profile: WorkspaceProfile) {
  const { saveWorkspace } = useSettingsMutations()
  const form = useForm({
    defaultValues: toFormValues(profile),
    validators: { onChange: workspaceProfileFormSchema, onSubmit: workspaceProfileFormSchema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(
        TEXT_FIELD_NAMES.map((name) => ({
          id: `ws-${name}`,
          errors: formApi.getFieldMeta(name)?.errors ?? []
        }))
      ),
    onSubmit: async ({ value, formApi }) => {
      const saved = await saveWorkspace.mutateAsync(workspaceProfileFormSchema.parse(value))
      formApi.reset(toFormValues(saved))
    }
  })
  const syncKey = JSON.stringify(toFormValues(profile))

  useEffect(() => {
    form.reset(JSON.parse(syncKey) as WorkspaceProfileFormValues)
  }, [form, syncKey])

  return { form, pending: saveWorkspace.isPending }
}

export type WorkspaceFormApi = ReturnType<typeof useWorkspaceForm>['form']

const TEXT_FIELDS = {
  name: {
    label: 'Nama toko',
    autoComplete: 'organization',
    placeholder: 'Contoh: Kopi Sudut Jalan…'
  },
  address: {
    label: 'Alamat',
    autoComplete: 'street-address',
    placeholder: 'Contoh: Jl. Melati No. 12, Bandung…',
    multiline: true
  },
  receiptFooter: {
    label: 'Catatan di bawah struk',
    placeholder: 'Contoh: Barang yang sudah dibeli tidak dapat ditukar…',
    description: 'Maksimal 200 karakter. Kosongkan jika tidak perlu.',
    multiline: true
  }
} as const

function WorkspaceTextField({
  form,
  name,
  disabled
}: {
  form: WorkspaceFormApi
  name: keyof typeof TEXT_FIELDS
  disabled: boolean
}) {
  return (
    <form.Field name={name}>
      {(field) => (
        <SettingsTextField
          {...TEXT_FIELDS[name]}
          id={`ws-${name}`}
          name={name}
          disabled={disabled}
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
  )
}

function WorkspaceIdentityFields({
  form,
  disabled
}: {
  form: WorkspaceFormApi
  disabled: boolean
}) {
  return (
    <>
      <WorkspaceTextField form={form} name="name" disabled={disabled} />
      <div className="grid grid-cols-1 gap-4">
        <form.Field name="businessType">
          {(field) => (
            <WorkspaceSelectField
              label="Jenis usaha"
              disabled={disabled}
              value={field.state.value}
              options={WORKSPACE_BUSINESS_OPTIONS}
              onChange={(next) => field.handleChange(next as typeof field.state.value)}
            />
          )}
        </form.Field>
        <form.Field name="timezone">
          {(field) => {
            const known = WORKSPACE_TIMEZONES.some((zone) => zone.value === field.state.value)
            return (
              <WorkspaceSelectField
                label="Zona waktu rekap harian"
                disabled={disabled}
                value={field.state.value}
                options={
                  known
                    ? WORKSPACE_TIMEZONES
                    : [
                        { value: field.state.value, label: field.state.value },
                        ...WORKSPACE_TIMEZONES
                      ]
                }
                onChange={field.handleChange}
              />
            )
          }}
        </form.Field>
      </div>
      <form.Subscribe selector={(state) => state.values.businessType === 'other_fnb'}>
        {(isOther) =>
          isOther && (
            <form.Field name="businessTypeLabel">
              {(field) => (
                <BusinessTypeLabelField
                  id="ws-businessTypeLabel"
                  value={field.state.value}
                  error={getFirstFieldError(
                    field.state.meta.errors,
                    field.state.meta.isBlurred || form.state.submissionAttempts > 0
                  )}
                  disabled={disabled}
                  onBlur={field.handleBlur}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
          )
        }
      </form.Subscribe>
    </>
  )
}

export function WorkspaceProfileForm({
  profile,
  canManage
}: {
  profile: WorkspaceProfile
  canManage: boolean
}) {
  const { form, pending } = useWorkspaceForm(profile)
  const dirty = useStore(form.store, (state) => !state.isDefaultValue)

  return (
    <SettingsRow
      title="Identitas & Struk"
      description={
        canManage
          ? 'Nama, alamat, telepon, dan catatan ini tercetak di struk pelanggan.'
          : 'Kamu bisa melihat data ini. Mengubahnya butuh izin mengelola toko.'
      }
    >
      <Card>
        <form
          method="POST"
          noValidate
          aria-label="Identitas toko dan struk"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            form.handleSubmit().catch(() => undefined)
          }}
        >
          <CardContent className="flex flex-col gap-4">
            <WorkspaceIdentityFields form={form} disabled={!canManage} />
            <WorkspaceTextField form={form} name="address" disabled={!canManage} />
            <form.Field name="phone">
              {(field) => (
                <PhoneField
                  id="ws-phone"
                  name="phone"
                  label="Nomor telepon"
                  placeholder="Contoh: 0812-3456-7890…"
                  disabled={!canManage}
                  value={field.state.value}
                  error={getFirstFieldError(
                    field.state.meta.errors,
                    field.state.meta.isBlurred || form.state.submissionAttempts > 0
                  )}
                  onBlur={field.handleBlur}
                  onValueChange={field.handleChange}
                />
              )}
            </form.Field>
            <WorkspaceTextField form={form} name="receiptFooter" disabled={!canManage} />
            <div className="grid grid-cols-1 gap-4">
              <WorkspaceRateField form={form} name="taxRateBps" disabled={!canManage} />
              <WorkspaceRateField form={form} name="serviceRateBps" disabled={!canManage} />
            </div>
          </CardContent>
          {canManage && (
            <SettingsFormActions
              dirty={dirty}
              pending={pending}
              label="Simpan Profil Toko"
              onReset={() => form.reset()}
            />
          )}
        </form>
      </Card>
    </SettingsRow>
  )
}
