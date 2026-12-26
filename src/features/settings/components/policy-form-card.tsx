'use client'

import { Label } from '@/components/ui/label'
import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { RupiahField } from '@/components/layout/rupiah-input'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { governancePolicyFormSchema } from '@/shared/ops-schemas'
import { resolveScanIntervalMinutes, splitScanIntervalMinutes } from '@/shared/scan-schedule'
import type { GovernancePolicy, GovernancePolicyPayload } from '../types'
import { PolicyScheduleFields } from './policy-schedule-fields'
import { SettingsFormActions } from './settings-form-actions'
import { SettingsTextField } from './settings-text-field'

function toPolicyDefaults(policy: GovernancePolicy) {
  return {
    proactiveScanEnabled: policy.proactiveScanEnabled,
    ...splitScanIntervalMinutes(policy.scanIntervalMinutes ?? policy.scanIntervalHours * 60),
    maxPoAmountIdr: policy.maxPoAmountIdr,
    maxDiscountPercent: policy.maxDiscountPercent,
    managerMaxPoAmountIdr: policy.managerMaxPoAmountIdr,
    managerMaxDiscountPercent: policy.managerMaxDiscountPercent,
    autoRestockEnabled: policy.autoRestockEnabled,
    autoRestockMaxOrderIdr: policy.autoRestockMaxOrderIdr,
    autoRestockDailyMaxIdr: policy.autoRestockDailyMaxIdr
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
      focusFirstInvalidField([
        {
          id: 'pol-customIntervalValue',
          errors: formApi.getFieldMeta('customIntervalValue')?.errors ?? []
        },
        ...LIMIT_FIELDS.map(({ name }) => ({
          id: `pol-${name}`,
          errors: formApi.getFieldMeta(name)?.errors ?? []
        }))
      ]),
    onSubmit: async ({ value, formApi }) => {
      const scanIntervalMinutes = resolveScanIntervalMinutes(
        value.schedulePreset,
        value.customIntervalValue,
        value.customIntervalUnit
      )
      if (scanIntervalMinutes === null) return
      await onSave({
        proactiveScanEnabled: value.proactiveScanEnabled,
        scanIntervalMinutes,
        maxPoAmountIdr: value.maxPoAmountIdr,
        maxDiscountPercent: value.maxDiscountPercent,
        managerMaxPoAmountIdr: value.managerMaxPoAmountIdr,
        managerMaxDiscountPercent: value.managerMaxDiscountPercent,
        autoRestockEnabled: value.autoRestockEnabled,
        autoRestockMaxOrderIdr: value.autoRestockMaxOrderIdr,
        autoRestockDailyMaxIdr: value.autoRestockDailyMaxIdr
      })
      formApi.reset(value)
    }
  })
}

export type PolicyFormApi = ReturnType<typeof usePolicyForm>

const LIMIT_FIELDS = [
  {
    name: 'maxPoAmountIdr',
    label: 'Batas belanja stok pemilik',
    placeholder: 'Contoh: 5.000.000…'
  },
  { name: 'maxDiscountPercent', label: 'Batas diskon pemilik (%)', placeholder: 'Contoh: 30…' },
  {
    name: 'managerMaxPoAmountIdr',
    label: 'Batas belanja stok manajer',
    placeholder: 'Contoh: 1.000.000…'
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
          {(field) => {
            const shared = {
              ...config,
              id: `pol-${config.name}`,
              disabled: !canGovern,
              error: getFirstFieldError(
                field.state.meta.errors,
                field.state.meta.isBlurred || form.state.submissionAttempts > 0
              ),
              onBlur: field.handleBlur
            }
            return config.name.endsWith('Idr') ? (
              <RupiahField
                {...shared}
                value={field.state.value}
                onValueChange={(next) => field.handleChange(next ?? 0)}
              />
            ) : (
              <SettingsTextField
                {...shared}
                type="number"
                inputMode="numeric"
                value={field.state.value}
                onChange={(value) => field.handleChange(value === '' ? 0 : Number(value))}
              />
            )
          }}
        </form.Field>
      ))}
    </div>
  )
}

const AUTO_RESTOCK_LIMITS = [
  {
    name: 'autoRestockMaxOrderIdr',
    label: 'Paling banyak per pesanan',
    placeholder: 'Contoh: 500.000…'
  },
  {
    name: 'autoRestockDailyMaxIdr',
    label: 'Paling banyak per hari',
    placeholder: 'Contoh: 1.500.000…'
  }
] as const

function AutoRestockFields({
  form,
  canGovern
}: {
  form: ReturnType<typeof usePolicyForm>
  canGovern: boolean
}) {
  const enabled = useStore(form.store, (state) => state.values.autoRestockEnabled)
  return (
    <div className="flex flex-col gap-3">
      <form.Field name="autoRestockEnabled">
        {(field) => (
          <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
            <Checkbox
              disabled={!canGovern}
              checked={field.state.value}
              onCheckedChange={(checked) => field.handleChange(Boolean(checked))}
            />
            <span>Belikan stok kecil secara otomatis</span>
          </Label>
        )}
      </form.Field>
      <p className="text-sm text-muted-foreground">
        Hanya untuk bahan atau menu yang pernah dibeli dari pemasok yang sama dan sudah terjual 14
        hari. Dicatat di Belanja Stok dan bisa dibatalkan.
      </p>
      {enabled && (
        <div className="grid grid-cols-1 gap-4 @lg/settings:grid-cols-2">
          {AUTO_RESTOCK_LIMITS.map((config) => (
            <form.Field key={config.name} name={config.name}>
              {(field) => (
                <RupiahField
                  {...config}
                  id={`pol-${config.name}`}
                  disabled={!canGovern}
                  error={getFirstFieldError(field.state.meta.errors, true)}
                  onBlur={field.handleBlur}
                  value={field.state.value}
                  onValueChange={(next) => field.handleChange(next ?? 0)}
                />
              )}
            </form.Field>
          ))}
        </div>
      )}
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
              <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
                <Checkbox
                  disabled={!canGovern}
                  checked={f.state.value}
                  onCheckedChange={(c) => f.handleChange(Boolean(c))}
                />
                <span>Izinkan pemeriksaan berkala otomatis</span>
              </Label>
            )}
          </form.Field>
          <PolicyScheduleFields form={form} canGovern={canGovern} />
          <PolicyFieldsGrid form={form} canGovern={canGovern} />
          <AutoRestockFields form={form} canGovern={canGovern} />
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
