'use client'

import { Label } from '@/components/ui/label'
import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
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
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { RupiahField } from '@/components/layout/rupiah-input'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { promoFormSchema } from '@/shared/catalog-schemas'
import { PROMO_TYPES } from '@/shared/enums'
import { formatBusinessDateKey, PROMO_TYPE_LABELS } from '@/shared/format'
import type { PromoItem, PromoSavePayload } from '../types'
import { ValidatedInput } from './validated-input'

function toDateStr(iso: string | undefined, offsetDays: number): string {
  return formatBusinessDateKey(iso ? new Date(iso) : new Date(Date.now() + offsetDays * 86400000))
}

function buildDefaults(editing: PromoItem | null) {
  return {
    code: editing?.code ?? '',
    name: editing?.name ?? '',
    promoType: editing?.promoType ?? ('percentage' as 'percentage' | 'fixed' | 'bundle'),
    discountValue: editing?.discountValue ?? 10,
    minPurchaseIdr: editing?.minPurchaseIdr ?? 0,
    startsAt: toDateStr(editing?.startsAt, 0),
    endsAt: toDateStr(editing?.endsAt, 7),
    isActive: editing?.isActive ?? true
  }
}

function usePromoForm(
  editing: PromoItem | null,
  onSave: (payload: PromoSavePayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: buildDefaults(editing),
    validators: { onSubmit: promoFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'promo-code', errors: formApi.getFieldMeta('code')?.errors ?? [] },
        { id: 'promo-name', errors: formApi.getFieldMeta('name')?.errors ?? [] },
        { id: 'promo-val', errors: formApi.getFieldMeta('discountValue')?.errors ?? [] },
        { id: 'promo-start', errors: formApi.getFieldMeta('startsAt')?.errors ?? [] },
        { id: 'promo-end', errors: formApi.getFieldMeta('endsAt')?.errors ?? [] }
      ])
    },
    onSubmit: async ({ value }) => {
      await onSave({
        code: value.code.trim().toUpperCase(),
        name: value.name.trim(),
        promoType: value.promoType,
        discountValue: value.discountValue,
        minPurchaseIdr: value.minPurchaseIdr,
        startsAt: new Date(`${value.startsAt}T00:00:00`).toISOString(),
        endsAt: new Date(`${value.endsAt}T23:59:59`).toISOString(),
        isActive: value.isActive
      })
      onClose()
    }
  })
}

function PromoDateFields({ form }: { form: ReturnType<typeof usePromoForm> }) {
  return (
    <div className="grid grid-cols-1 gap-4">
      <form.Field name="startsAt">
        {(field) => (
          <ValidatedInput
            label="Mulai"
            errors={field.state.meta.errors}
            id="promo-start"
            name="startsAt"
            type="date"
            placeholder="YYYY-MM-DD…"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <form.Field name="endsAt">
        {(field) => (
          <ValidatedInput
            label="Berakhir"
            errors={field.state.meta.errors}
            id="promo-end"
            name="endsAt"
            type="date"
            placeholder="YYYY-MM-DD…"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
    </div>
  )
}

function PromoValueField({ form }: { form: ReturnType<typeof usePromoForm> }) {
  return (
    <form.Subscribe selector={(state) => state.values.promoType === 'percentage'}>
      {(isPercent) => (
        <form.Field name="discountValue">
          {(field) =>
            isPercent ? (
              <NumberStepperField
                label="Potongan (%)"
                error={getFirstFieldError(field.state.meta.errors, true)}
                id="promo-val"
                name="discountValue"
                min={1}
                max={100}
                placeholder="10…"
                value={field.state.value}
                onValueChange={(next) => field.handleChange(next ?? 1)}
              />
            ) : (
              <RupiahField
                label="Potongan"
                error={getFirstFieldError(field.state.meta.errors, true)}
                id="promo-val"
                name="discountValue"
                placeholder="5.000…"
                value={field.state.value}
                onValueChange={(next) => field.handleChange(next ?? 0)}
              />
            )
          }
        </form.Field>
      )}
    </form.Subscribe>
  )
}

function PromoFields({ form }: { form: ReturnType<typeof usePromoForm> }) {
  return (
    <>
      <form.Field name="code">
        {(field) => (
          <ValidatedInput
            label="Kode promo"
            errors={field.state.meta.errors}
            id="promo-code"
            name="code"
            placeholder="GAJIAN10…"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <form.Field name="name">
        {(field) => (
          <ValidatedInput
            label="Nama promo"
            errors={field.state.meta.errors}
            id="promo-name"
            name="name"
            placeholder="Diskon Akhir Bulan…"
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <div className="grid grid-cols-1 gap-4">
        <form.Field name="promoType">
          {(field) => (
            <Field>
              <FieldLabel>Jenis</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
              >
                <SelectTrigger aria-label="Jenis" className="w-full">
                  <SelectValue>{PROMO_TYPE_LABELS[field.state.value]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {PROMO_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {PROMO_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
        <PromoValueField form={form} />
      </div>
      <PromoDateFields form={form} />
      <form.Field name="isActive">
        {(field) => (
          <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
            <Checkbox
              checked={field.state.value}
              onCheckedChange={(c) => field.handleChange(Boolean(c))}
            />
            <span>Aktif digunakan</span>
          </Label>
        )}
      </form.Field>
    </>
  )
}

export function PromoFormSheet({
  open,
  onOpenChange,
  editing,
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: PromoItem | null
  pending: boolean
  onSave: (payload: PromoSavePayload) => Promise<void>
}) {
  const form = usePromoForm(editing, onSave, () => onOpenChange(false))
  useEffect(() => {
    if (open) form.reset(buildDefaults(editing))
  }, [editing, form, open])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah promo' : 'Buat promo baru'}
      description="Tentukan kode, potongan, dan masa berlaku."
      submitLabel="Simpan Promo"
      pending={pending}
      form={form}
    >
      <PromoFields form={form} />
    </FormSheetFrame>
  )
}
