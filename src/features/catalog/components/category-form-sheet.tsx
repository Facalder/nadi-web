'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { categoryFormSchema } from '@/shared/catalog-schemas'
import { useCategoryMutations } from '../hooks/use-categories'
import type { ProductCategory } from '../types'

export function CategoryFormSheet({
  open,
  onOpenChange,
  editing = null,
  onSaved
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: ProductCategory | null
  onSaved?: (category: ProductCategory) => void
}) {
  const { save } = useCategoryMutations()
  const form = useForm({
    defaultValues: { name: editing?.name ?? '' },
    validators: { onSubmit: categoryFormSchema },
    onSubmit: async ({ value }) => {
      const saved = await save.mutateAsync({ id: editing?.id, name: value.name.trim() })
      onSaved?.(saved)
      onOpenChange(false)
    }
  })
  useEffect(() => {
    if (open) form.reset({ name: editing?.name ?? '' })
  }, [editing, form, open])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah kategori' : 'Tambah kategori'}
      description={
        editing
          ? 'Nama baru langsung dipakai semua menu di kategori ini.'
          : 'Kategori membantu kasir menemukan menu lebih cepat.'
      }
      submitLabel="Simpan Kategori"
      pending={save.isPending}
      form={form}
    >
      <form.Field name="name">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="category-name">Nama kategori</FieldLabel>
              <Input
                id="category-name"
                name="name"
                autoComplete="off"
                placeholder="Contoh: Minuman Dingin…"
                maxLength={60}
                aria-invalid={Boolean(err)}
                aria-describedby={err ? 'category-name-error' : undefined}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError id="category-name-error">{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
    </FormSheetFrame>
  )
}
