'use client'

import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import { CASHFLOW_CATEGORIES, CASHFLOW_ENTRY_TYPES } from '@/shared/enums'
import { CASHFLOW_CATEGORY_LABELS, CASHFLOW_TYPE_LABELS } from '@/shared/format'
import { cashflowFormSchema } from '@/shared/ops-schemas'
import type { CreateCashflowPayload } from '../types'

function useCashflowForm(onSave: (p: CreateCashflowPayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: {
      entryType: 'expense' as 'expense' | 'other_income',
      category: 'operasional' as (typeof CASHFLOW_CATEGORIES)[number],
      description: '',
      amountIdr: 0
    },
    validators: { onSubmit: cashflowFormSchema },
    onSubmit: async ({ value, formApi }) => {
      await onSave(value)
      formApi.reset()
      onClose()
    }
  })
}

function CashflowFields({ form }: { form: ReturnType<typeof useCashflowForm> }) {
  return (
    <>
      <form.Field name="entryType">
        {(field) => (
          <Field>
            <FieldLabel>Jenis catatan</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{CASHFLOW_TYPE_LABELS[field.state.value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CASHFLOW_ENTRY_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {CASHFLOW_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      <form.Field name="category">
        {(field) => (
          <Field>
            <FieldLabel>Kategori</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{CASHFLOW_CATEGORY_LABELS[field.state.value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CASHFLOW_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CASHFLOW_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      <form.Field name="description">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="cf-desc">Keterangan</FieldLabel>
              <Input
                id="cf-desc"
                name="description"
                autoComplete="off"
                placeholder="Contoh: Beli es batu…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="amountIdr">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="cf-amount">Nominal (Rp)</FieldLabel>
              <Input
                id="cf-amount"
                name="amountIdr"
                type="number"
                min={1}
                autoComplete="off"
                placeholder="50000…"
                value={field.state.value}
                onChange={(e) =>
                  field.handleChange(e.target.value === '' ? 0 : Number(e.target.value))
                }
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
    </>
  )
}

export function CashflowFormSheet({
  open,
  onOpenChange,
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  pending: boolean
  onSave: (p: CreateCashflowPayload) => Promise<void>
}) {
  const form = useCashflowForm(onSave, () => onOpenChange(false))
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Catat uang masuk atau keluar"
      description="Masukkan keterangan dan nominal Rupiah."
      submitLabel="Simpan Catatan"
      pending={pending}
      onSubmit={() => void form.handleSubmit()}
    >
      <CashflowFields form={form} />
    </FormSheetFrame>
  )
}
