'use client'

import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { z } from 'zod'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import { cn } from 'cn'

export function BatchToggleField({
  checked,
  label,
  error,
  onCheckedChange,
  children
}: {
  checked: boolean
  label: string
  error?: string
  onCheckedChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <Card
      size="sm"
      className={cn(
        'gap-3 px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-150',
        checked && 'border-primary/45 bg-primary/[0.04] dark:border-primary/55 dark:bg-primary/10'
      )}
    >
      <Field data-invalid={Boolean(error)} className="gap-2.5">
        <Label className="flex min-h-6 cursor-pointer items-center gap-2.5 text-sm font-medium">
          <Checkbox checked={checked} onCheckedChange={(next) => onCheckedChange(Boolean(next))} />
          <span>{label}</span>
        </Label>
        {checked && children}
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </Card>
  )
}

export function BatchCategoryToggle({
  checked,
  onCheckedChange,
  value,
  onChange,
  error,
  options,
  ariaLabel,
  placeholder
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  value: string
  onChange: (next: string) => void
  error?: string
  options: ReadonlyArray<{ value: string; label: string }>
  ariaLabel: string
  placeholder: string
}) {
  return (
    <BatchToggleField checked={checked} label="Ubah kategori" onCheckedChange={onCheckedChange}>
      {options.length > 0 ? (
        <BatchSelectField
          ariaLabel={ariaLabel}
          value={value}
          options={options}
          onChange={onChange}
        />
      ) : (
        <Input
          name="batchCategory"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {error && <FieldError>{error}</FieldError>}
    </BatchToggleField>
  )
}

export function BatchSelectField({
  ariaLabel,
  value,
  options,
  onChange
}: {
  ariaLabel: string
  value: string
  options: ReadonlyArray<{ value: string; label: string }>
  onChange: (next: string) => void
}) {
  const current = options.find((opt) => opt.value === value)?.label ?? (value || 'Pilih')
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger aria-label={ariaLabel} className="w-full">
        <SelectValue>{current}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

const promoBatchFormSchema = z.object({
  status: z.enum(['active', 'inactive'])
})

const supplierBatchFormSchema = z.object({
  leadTimeDays: z
    .string()
    .trim()
    .refine(
      (v) => v.length > 0 && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 365,
      'Lama kirim harus bilangan bulat 0 sampai 365 hari.'
    )
})

export function PromoBatchSheet({
  open,
  onOpenChange,
  selectedCount,
  pending,
  onSubmit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedCount: number
  pending: boolean
  onSubmit: (patch: { isActive: boolean }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { status: 'active' as 'active' | 'inactive' },
    validators: { onSubmit: promoBatchFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit({ isActive: value.status === 'active' })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (open) form.reset({ status: 'active' })
  }, [open, form])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      title={`Ubah ${selectedCount} promo sekaligus`}
      description="Atur status aktif untuk seluruh promo yang sedang dipilih."
      submitLabel={`Terapkan ke ${selectedCount} promo`}
      pending={pending}
    >
      <form.Field name="status">
        {(field) => (
          <Field>
            <FieldLabel>Status promo</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as 'active' | 'inactive')}
            >
              <SelectTrigger aria-label="Status promo" className="w-full">
                <SelectValue>{field.state.value === 'active' ? 'Aktif' : 'Nonaktif'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="active">Aktif</SelectItem>
                  <SelectItem value="inactive">Nonaktif</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
    </FormSheetFrame>
  )
}

export function SupplierBatchSheet({
  open,
  onOpenChange,
  selectedCount,
  pending,
  onSubmit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedCount: number
  pending: boolean
  onSubmit: (patch: { leadTimeDays: number }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { leadTimeDays: '2' },
    validators: { onSubmit: supplierBatchFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit({ leadTimeDays: Number(value.leadTimeDays) })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (open) form.reset({ leadTimeDays: '2' })
  }, [open, form])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      title={`Ubah ${selectedCount} pemasok sekaligus`}
      description="Perbarui estimasi lama kirim untuk seluruh pemasok yang dipilih."
      submitLabel={`Terapkan ke ${selectedCount} pemasok`}
      pending={pending}
    >
      <form.Field name="leadTimeDays">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="batch-lead-time">Lama kirim (hari)</FieldLabel>
              <Input
                id="batch-lead-time"
                name="batchLeadTimeDays"
                type="number"
                inputMode="numeric"
                min={0}
                max={365}
                autoComplete="off"
                placeholder="Contoh: 2…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
    </FormSheetFrame>
  )
}
