'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { governancePolicyFormSchema } from '@/shared/ops-schemas'
import type { GovernancePolicy, GovernancePolicyPayload } from '../types'
import { SettingsFormActions } from './settings-form-actions'
import { SettingsTextField } from './settings-text-field'

const INTERVAL_OPTIONS = [
  { value: '6', label: 'Setiap 6 jam' },
  { value: '24', label: 'Setiap hari (24 jam)' },
  { value: '72', label: 'Setiap 3 hari' },
  { value: '168', label: 'Seminggu sekali' }
] as const

function toPolicyDefaults(policy: GovernancePolicy) {
  return {
    proactiveScanEnabled: policy.proactiveScanEnabled,
    scanIntervalHours: policy.scanIntervalHours,
    maxPoAmountIdr: policy.maxPoAmountIdr,
    maxDiscountPercent: policy.maxDiscountPercent,
    managerMaxPoAmountIdr: policy.managerMaxPoAmountIdr,
    managerMaxDiscountPercent: policy.managerMaxDiscountPercent
  }
}

function usePolicyForm(
  policy: GovernancePolicy,
  onSave: (payload: GovernancePolicyPayload) => Promise<void>
) {
  return useForm({
    defaultValues: toPolicyDefaults(policy),
    validators: { onChange: governancePolicyFormSchema, onSubmit: governancePolicyFormSchema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(
        LIMIT_FIELDS.map(({ name }) => ({
          id: `pol-${name}`,
          errors: formApi.getFieldMeta(name)?.errors ?? []
        }))
      ),
    onSubmit: async ({ value, formApi }) => {
      await onSave(value)
      formApi.reset(value)
    }
  })
}

const LIMIT_FIELDS = [
  { name: 'maxPoAmountIdr', label: 'Batas PO pemilik (Rp)', placeholder: 'Contoh: 5000000…' },
  { name: 'maxDiscountPercent', label: 'Batas diskon pemilik (%)', placeholder: 'Contoh: 30…' },
  {
    name: 'managerMaxPoAmountIdr',
    label: 'Batas PO manajer (Rp)',
    placeholder: 'Contoh: 1000000…'
  },
  {
    name: 'managerMaxDiscountPercent',
    label: 'Batas diskon manajer (%)',
    placeholder: 'Contoh: 15…'
  }
] as const

function PolicyFieldsGrid({
  form,
  canGovern
}: {
  form: ReturnType<typeof usePolicyForm>
  canGovern: boolean
}) {
  return (
    <div className="grid grid-cols-1 gap-4 @lg/settings:grid-cols-2">
      {LIMIT_FIELDS.map((config) => (
        <form.Field key={config.name} name={config.name}>
          {(field) => (
            <SettingsTextField
              {...config}
              id={`pol-${config.name}`}
              type="number"
              inputMode="numeric"
              disabled={!canGovern}
              value={field.state.value}
              error={getFirstFieldError(
                field.state.meta.errors,
                field.state.meta.isBlurred || form.state.submissionAttempts > 0
              )}
              onBlur={field.handleBlur}
              onChange={(value) => field.handleChange(value === '' ? 0 : Number(value))}
            />
          )}
        </form.Field>
      ))}
    </div>
  )
}

export function PolicyFormCard({
  policy,
  canGovern,
  pending,
  onSave
}: {
  policy: GovernancePolicy
  canGovern: boolean
  pending: boolean
  onSave: (payload: GovernancePolicyPayload) => Promise<void>
}) {
  const form = usePolicyForm(policy, onSave)
  const dirty = useStore(form.store, (state) => !state.isDefaultValue)
  useEffect(() => {
    form.reset(toPolicyDefaults(policy))
  }, [form, policy])

  return (
    <Card>
      <form
        method="POST"
        noValidate
        aria-label="Aturan asisten"
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          form.handleSubmit().catch(() => undefined)
        }}
      >
        <CardContent className="flex flex-col gap-4">
          <form.Field name="proactiveScanEnabled">
            {(f) => (
              <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
                <Checkbox
                  disabled={!canGovern}
                  checked={f.state.value}
                  onCheckedChange={(c) => f.handleChange(Boolean(c))}
                />
                <span>Izinkan pemeriksaan berkala otomatis</span>
              </label>
            )}
          </form.Field>
          <form.Field name="scanIntervalHours">
            {(f) => (
              <Field>
                <FieldLabel>Jadwal pemeriksaan</FieldLabel>
                <Select
                  disabled={!canGovern}
                  value={String(f.state.value)}
                  onValueChange={(v) => v && f.handleChange(Number(v) as 6 | 24 | 72 | 168)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {INTERVAL_OPTIONS.find((o) => o.value === String(f.state.value))?.label ??
                        String(f.state.value)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {INTERVAL_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            )}
          </form.Field>
          <PolicyFieldsGrid form={form} canGovern={canGovern} />
        </CardContent>
        {canGovern && (
          <SettingsFormActions
            dirty={dirty}
            pending={pending}
            label="Simpan Aturan"
            onReset={() => form.reset()}
          />
        )}
      </form>
    </Card>
  )
}
