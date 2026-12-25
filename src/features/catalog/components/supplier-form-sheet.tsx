'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { supplierFormSchema } from '@/shared/catalog-schemas'
import type { SupplierItem, SupplierSavePayload } from '../types'

function useSupplierForm(onSave: (p: SupplierSavePayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: { name: '', contactName: '', phone: '', email: '', leadTimeDays: 2, notes: '' },
    validators: { onSubmit: supplierFormSchema },
    onSubmit: async ({ value }) => {
      await onSave({
        name: value.name.trim(),
        contactName: value.contactName.trim() || null,
        phone: value.phone.trim() || null,
        email: value.email.trim() || null,
        leadTimeDays: value.leadTimeDays,
        notes: value.notes.trim() || null
      })
      onClose()
    }
  })
}

export function SupplierFormSheet({
  open,
  onOpenChange,
  editing,
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: SupplierItem | null
  pending: boolean
  onSave: (payload: SupplierSavePayload) => Promise<void>
}) {
  const form = useSupplierForm(onSave, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      name: editing?.name ?? '',
      contactName: editing?.contactName ?? '',
      phone: editing?.phone ?? '',
      email: editing?.email ?? '',
      leadTimeDays: editing?.leadTimeDays ?? 2,
      notes: editing?.notes ?? ''
    })
  }, [editing, form, open])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah pemasok' : 'Tambah pemasok'}
      description="Masukkan kontak pemasok barangmu."
      submitLabel="Simpan Pemasok"
      pending={pending}
      onSubmit={() => void form.handleSubmit()}
    >
      <form.Field name="name">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="sup-name">Nama pemasok</FieldLabel>
              <Input
                id="sup-name"
                name="name"
                autoComplete="organization"
                placeholder="Contoh: Toko Bahan Kopi…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="contactName">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="sup-pic">Nama penanggung jawab</FieldLabel>
            <Input
              id="sup-pic"
              name="contactName"
              autoComplete="name"
              placeholder="Pak Budi…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="phone">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="sup-phone">Nomor WhatsApp / Telepon</FieldLabel>
            <Input
              id="sup-phone"
              name="phone"
              autoComplete="tel"
              placeholder="08123456789…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
      <form.Field name="leadTimeDays">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="sup-lead">Lama kirim (hari)</FieldLabel>
            <Input
              id="sup-lead"
              name="leadTimeDays"
              type="number"
              min={0}
              autoComplete="off"
              placeholder="2…"
              value={field.state.value}
              onChange={(e) =>
                field.handleChange(e.target.value === '' ? 0 : Number(e.target.value))
              }
            />
          </Field>
        )}
      </form.Field>
    </FormSheetFrame>
  )
}
