'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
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
import { customerSheetFormSchema, customerSheetUpdateFormSchema } from '@/shared/catalog-schemas'
import { CUSTOMER_SEGMENTS } from '@/shared/enums'
import { CUSTOMER_SEGMENT_LABELS } from '@/shared/format'
import type { CustomerItem, CustomerSavePayload } from '../types'

function useCustomerForm(
  isEditing: boolean,
  onSave: (p: CustomerSavePayload) => Promise<void>,
  onClose: () => void
) {
  const schema = isEditing ? customerSheetUpdateFormSchema : customerSheetFormSchema
  return useForm({
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      address: '',
      segmentTag: 'new' as 'new' | 'regular' | 'vip' | 'dormant',
      doNotContact: false
    },
    validators: { onChange: schema, onSubmit: schema },
    onSubmit: async ({ value }) => {
      await onSave({
        fullName: value.fullName.trim(),
        phone: value.phone.trim() || null,
        email: value.email.trim() || null,
        address: value.address.trim() || null,
        segmentTag: value.segmentTag,
        ...(isEditing && { doNotContact: value.doNotContact })
      })
      onClose()
    }
  })
}

function CustomerFields({
  form,
  isEditing
}: {
  form: ReturnType<typeof useCustomerForm>
  isEditing: boolean
}) {
  return (
    <>
      <form.Field name="fullName">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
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
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="phone">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="cust-phone">
                Nomor WhatsApp / HP {isEditing ? '(disarankan)' : '(wajib)'}
              </FieldLabel>
              <Input
                id="cust-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="081234567890 atau +62812…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              <FieldDescription>
                Format +62 dan 08 disamakan otomatis agar pelanggan bernama sama tidak tertukar.
              </FieldDescription>
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="segmentTag">
        {(field) => (
          <Field>
            <FieldLabel>Kelompok</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
            >
              <SelectTrigger aria-label="Kelompok" className="w-full">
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
      {isEditing && (
        <form.Field name="doNotContact">
          {(field) => (
            <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
              <Checkbox
                checked={field.state.value}
                onCheckedChange={(checked) => field.handleChange(Boolean(checked))}
              />
              <span>Jangan hubungi (pelanggan tidak mau dikirimi pesan)</span>
            </Label>
          )}
        </form.Field>
      )}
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
  const isEditing = Boolean(editing)
  const form = useCustomerForm(isEditing, onSave, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      fullName: editing?.fullName ?? '',
      phone: editing?.phone ?? '',
      email: editing?.email ?? '',
      address: editing?.address ?? '',
      segmentTag: editing?.segmentTag ?? 'new',
      doNotContact: editing?.doNotContact ?? false
    })
  }, [editing, form, open])
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah pelanggan' : 'Tambah pelanggan'}
      description="Nomor WA unik dipakai untuk membedakan pelanggan yang memiliki nama sama."
      submitLabel="Simpan Pelanggan"
      pending={pending}
      form={form}
    >
      <CustomerFields form={form} isEditing={isEditing} />
    </FormSheetFrame>
  )
}
