'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { z } from 'zod'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { CASHFLOW_CATEGORIES, type CashflowCategory } from '@/shared/enums'
import { CASHFLOW_CATEGORY_LABELS } from '@/shared/format'

const cashflowBatchFormSchema = z.object({
  category: z.enum(CASHFLOW_CATEGORIES)
})

export function CashflowBatchSheet({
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
  onSubmit: (patch: { category: CashflowCategory }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { category: 'operasional' as CashflowCategory },
    validators: { onSubmit: cashflowBatchFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit({ category: value.category })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (open) form.reset({ category: 'operasional' })
  }, [open, form])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      title={`Ubah kategori ${selectedCount} catatan`}
      description="Catatan otomatis dari belanja stok akan dilewati otomatis."
      submitLabel={`Terapkan ke ${selectedCount} catatan`}
      pending={pending}
    >
      <form.Field name="category">
        {(field) => (
          <Field>
            <FieldLabel>Kategori baru</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => v && field.handleChange(v as CashflowCategory)}
            >
              <SelectTrigger aria-label="Kategori baru" className="w-full">
                <SelectValue>{CASHFLOW_CATEGORY_LABELS[field.state.value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CASHFLOW_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {CASHFLOW_CATEGORY_LABELS[category]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
    </FormSheetFrame>
  )
}
