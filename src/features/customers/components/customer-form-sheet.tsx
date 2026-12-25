'use client'

import { useEffect } from 'react'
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
import { customerFormSchema } from '@/shared/catalog-schemas'
import { CUSTOMER_SEGMENTS } from '@/shared/enums'
import { CUSTOMER_SEGMENT_LABELS } from '@/shared/format'
import type { CustomerItem, CustomerSavePayload } from '../types'

function useCustomerForm(onSave: (p: CustomerSavePayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      address: '',
      segmentTag: 'new' as 'new' | 'regular' | 'vip' | 'dormant'
    },
    validators: { onSubmit: customerFormSchema },
    onSubmit: async ({ value }) => {
      await onSave({
        fullName: value.fullName.trim(),
        phone: value.phone.trim() || null,
        email: value.email.trim() || null,
        address: value.address.trim() || null,
        segmentTag: value.segmentTag
      })
      onClose()
    }
  })
}

function CustomerFields({ form }: { form: ReturnType<typeof useCustomerForm> }) {
  return (
    <>
      <form.Field name="fullName">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="cust-name">Nama pelanggan</FieldLabel>
              <Input
                id="cust-name"
                name="fullName"
                autoComplete="name"
                placeholder="Contoh: Ibu Sari…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="phone">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="cust-phone">Nomor WhatsApp / Telepon</FieldLabel>
            <Input
              id="cust-phone"
              name="phone"
              autoComplete="tel"
              placeholder="08123456789…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="segmentTag">
        {(field) => (
          <Field>
            <FieldLabel>Kelompok</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{CUSTOMER_SEGMENT_LABELS[field.state.value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CUSTOMER_SEGMENTS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {CUSTOMER_SEGMENT_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      <form.Field name="address">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="cust-addr">Alamat (opsional)</FieldLabel>
            <Input
              id="cust-addr"
              name="address"
              autoComplete="street-address"
              placeholder="Jl. Melati No. 12…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
    </>
  )
}

export function CustomerFormSheet({
  open,
  onOpenChange,
  editing,
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: CustomerItem | null
  pending: boolean
  onSave: (payload: CustomerSavePayload) => Promise<void>
}) {
  const form = useCustomerForm(onSave, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      fullName: editing?.fullName ?? '',
      phone: editing?.phone ?? '',
      email: editing?.email ?? '',
      address: editing?.address ?? '',
      segmentTag: editing?.segmentTag ?? 'new'
    })
  }, [editing, form, open])
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah pelanggan' : 'Tambah pelanggan'}
      description="Masukkan nama, kontak, dan kelompok pelanggan."
      submitLabel="Simpan Pelanggan"
      pending={pending}
      onSubmit={() => void form.handleSubmit()}
    >
      <CustomerFields form={form} />
    </FormSheetFrame>
  )
}
