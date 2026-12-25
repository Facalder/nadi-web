'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { promoFormSchema } from '@/shared/catalog-schemas'
import { PROMO_TYPES } from '@/shared/enums'
import { formatBusinessDateKey, PROMO_TYPE_LABELS } from '@/shared/format'
import type { PromoItem, PromoSavePayload } from '../types'

function toDateStr(iso: string | undefined, offsetDays = 0): string {
  if (iso) return iso.slice(0, 10)
  return formatBusinessDateKey(new Date(Date.now() + offsetDays * 86400000))
}

function usePromoForm(onSave: (payload: PromoSavePayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: {
      code: '',
      name: '',
      promoType: 'percentage' as 'percentage' | 'fixed' | 'bundle',
      discountValue: 10,
      minPurchaseIdr: 0,
      startsAt: '',
      endsAt: '',
      isActive: true
    },
    validators: { onSubmit: promoFormSchema },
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
    <div className="grid grid-cols-2 gap-3">
      <form.Field name="startsAt">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="promo-start">Mulai</FieldLabel>
            <Input
              id="promo-start"
              name="startsAt"
              type="date"
              autoComplete="off"
              placeholder="YYYY-MM-DD…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="endsAt">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="promo-end">Berakhir</FieldLabel>
            <Input
              id="promo-end"
              name="endsAt"
              type="date"
              autoComplete="off"
              placeholder="YYYY-MM-DD…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
    </div>
  )
}

function PromoFields({ form }: { form: ReturnType<typeof usePromoForm> }) {
  return (
    <>
      <form.Field name="code">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="promo-code">Kode promo</FieldLabel>
            <Input
              id="promo-code"
              name="code"
              autoComplete="off"
              placeholder="GAJIAN10…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="name">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="promo-name">Nama promo</FieldLabel>
            <Input
              id="promo-name"
              name="name"
              autoComplete="off"
              placeholder="Diskon Akhir Bulan…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
      <div className="grid grid-cols-2 gap-3">
        <form.Field name="promoType">
          {(field) => (
            <Field>
              <FieldLabel>Jenis</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
              >
                <SelectTrigger className="w-full">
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
        <form.Field name="discountValue">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="promo-val">Nilai</FieldLabel>
              <Input
                id="promo-val"
                name="discountValue"
                type="number"
                min={1}
                autoComplete="off"
                placeholder="10…"
                value={field.state.value}
                onChange={(e) =>
                  field.handleChange(e.target.value === '' ? 1 : Number(e.target.value))
                }
              />
            </Field>
          )}
        </form.Field>
      </div>
      <PromoDateFields form={form} />
      <form.Field name="isActive">
        {(field) => (
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox
              checked={field.state.value}
              onCheckedChange={(c) => field.handleChange(Boolean(c))}
            />
            <span>Aktif digunakan</span>
          </label>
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
  const form = usePromoForm(onSave, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      code: editing?.code ?? '',
      name: editing?.name ?? '',
      promoType: editing?.promoType ?? 'percentage',
      discountValue: editing?.discountValue ?? 10,
      minPurchaseIdr: editing?.minPurchaseIdr ?? 0,
      startsAt: toDateStr(editing?.startsAt, 0),
      endsAt: toDateStr(editing?.endsAt, 7),
      isActive: editing?.isActive ?? true
    })
  }, [editing, form, open])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah promo' : 'Buat promo baru'}
      description="Tentukan kode, potongan, dan masa berlaku."
      submitLabel="Simpan Promo"
      pending={pending}
      onSubmit={() => void form.handleSubmit()}
    >
      <PromoFields form={form} />
    </FormSheetFrame>
  )
}
