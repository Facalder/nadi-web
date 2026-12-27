'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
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

function useCashflowForm(
  defaultEntryType: 'expense' | 'other_income',
  activeShiftId: string | null,
  onSave: (p: CreateCashflowPayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: {
      entryType: defaultEntryType,
      category: 'operasional' as (typeof CASHFLOW_CATEGORIES)[number],
      description: '',
      amountIdr: 0,
      useActiveShift: Boolean(activeShiftId)
    },
    validators: { onSubmit: cashflowFormSchema },
    onSubmit: async ({ value, formApi }) => {
      await onSave({
        entryType: value.entryType,
        category: value.category,
        description: value.description,
        amountIdr: value.amountIdr,
        shiftId: value.useActiveShift && activeShiftId ? activeShiftId : null
      })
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
              <SelectTrigger aria-label="Jenis catatan" className="w-full">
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
              <SelectTrigger aria-label="Kategori" className="w-full">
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
            <RupiahField
              id="cf-amount"
              name="amountIdr"
              label="Nominal"
              placeholder="50.000…"
              error={err}
              value={field.state.value}
              onValueChange={(next) => field.handleChange(next ?? 0)}
            />
          )
        }}
      </form.Field>
    </>
  )
}

function ActiveShiftField({ form }: { form: ReturnType<typeof useCashflowForm> }) {
  return (
    <form.Field name="useActiveShift">
      {(field) => (
        <Field orientation="horizontal" className="items-start gap-2.5 pt-1">
          <Checkbox
            id="cf-use-shift"
            name="useActiveShift"
            checked={field.state.value}
            onCheckedChange={(checked) => field.handleChange(Boolean(checked))}
            className="mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <FieldLabel htmlFor="cf-use-shift" className="cursor-pointer font-medium">
              Gunakan uang laci shift kasir aktif
            </FieldLabel>
            <FieldDescription>
              Nominal ini ikut dihitung pada kas diharapkan saat tutup shift.
            </FieldDescription>
          </div>
        </Field>
      )}
    </form.Field>
  )
}

export function CashflowFormSheet({
  open,
  onOpenChange,
  defaultEntryType = 'expense',
  activeShiftId = null,
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  defaultEntryType?: 'expense' | 'other_income'
  activeShiftId?: string | null
  pending: boolean
  onSave: (p: CreateCashflowPayload) => Promise<void>
}) {
  const form = useCashflowForm(defaultEntryType, activeShiftId, onSave, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      entryType: defaultEntryType,
      category: 'operasional',
      description: '',
      amountIdr: 0,
      useActiveShift: Boolean(activeShiftId)
    })
  }, [activeShiftId, defaultEntryType, form, open])
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Catat uang masuk atau keluar"
      description="Masukkan keterangan dan nominal Rupiah."
      submitLabel="Simpan Catatan"
      pending={pending}
      form={form}
    >
      <CashflowFields form={form} />
      {activeShiftId && <ActiveShiftField form={form} />}
    </FormSheetFrame>
  )
}
