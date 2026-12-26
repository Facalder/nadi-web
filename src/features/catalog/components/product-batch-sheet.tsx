'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { z } from 'zod'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import type { ProductBatchActionInput } from '@/shared/batch-schemas'
import { useCategoriesQuery } from '../hooks/use-categories'
import { BatchSelectField, BatchToggleField } from './catalog-batch-sheets'

type ProductPatch = Extract<ProductBatchActionInput, { action: 'update' }>['patch']

const productBatchFormSchema = z
  .object({
    applyIsActive: z.boolean(),
    isActive: z.enum(['active', 'inactive']),
    applyCategory: z.boolean(),
    category: z.string(),
    applyRequiresKitchen: z.boolean(),
    requiresKitchen: z.enum(['yes', 'no']),
    applyMinStock: z.boolean(),
    minStockThreshold: z.string()
  })
  .superRefine((val, ctx) => {
    if (
      !val.applyIsActive &&
      !val.applyCategory &&
      !val.applyRequiresKitchen &&
      !val.applyMinStock
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['applyIsActive'],
        message: 'Centang minimal satu kolom yang ingin diubah.'
      })
    }
    if (val.applyCategory && !val.category.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'Kategori wajib diisi.'
      })
    }
    if (val.applyMinStock) {
      const parsed = Number(val.minStockThreshold)
      if (
        !val.minStockThreshold.trim() ||
        !Number.isInteger(parsed) ||
        parsed < 0 ||
        parsed > 1000000
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['minStockThreshold'],
          message: 'Batas stok harus bilangan bulat 0 sampai 1.000.000.'
        })
      }
    }
  })

const STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif dijual' },
  { value: 'inactive', label: 'Nonaktif' }
] as const

const KITCHEN_OPTIONS = [
  { value: 'yes', label: 'Masuk antrean dapur' },
  { value: 'no', label: 'Langsung selesai di kasir' }
] as const

function useProductBatchForm(
  onSubmit: (patch: ProductPatch) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: {
      applyIsActive: false,
      isActive: 'active' as 'active' | 'inactive',
      applyCategory: false,
      category: '',
      applyRequiresKitchen: false,
      requiresKitchen: 'yes' as 'yes' | 'no',
      applyMinStock: false,
      minStockThreshold: '5'
    },
    validators: { onSubmit: productBatchFormSchema },
    onSubmit: async ({ value }) => {
      const patch: ProductPatch = {}
      if (value.applyIsActive) patch.isActive = value.isActive === 'active'
      if (value.applyCategory) patch.category = value.category.trim()
      if (value.applyRequiresKitchen) patch.requiresKitchen = value.requiresKitchen === 'yes'
      if (value.applyMinStock) patch.minStockThreshold = Number(value.minStockThreshold)
      await onSubmit(patch)
      onClose()
    }
  })
}

function ProductBatchFields({
  form,
  categoryOptions,
  submitted
}: {
  form: ReturnType<typeof useProductBatchForm>
  categoryOptions: ReadonlyArray<{ value: string; label: string }>
  submitted: boolean
}) {
  return (
    <>
      <form.Field name="applyIsActive">
        {(t) => (
          <BatchToggleField
            checked={t.state.value}
            label="Ubah status jual"
            error={getFirstFieldError(t.state.meta.errors, submitted)}
            onCheckedChange={t.handleChange}
          >
            <form.Field name="isActive">
              {(f) => (
                <BatchSelectField
                  ariaLabel="Status jual"
                  value={f.state.value}
                  options={STATUS_OPTIONS}
                  onChange={(v) => f.handleChange(v as 'active' | 'inactive')}
                />
              )}
            </form.Field>
          </BatchToggleField>
        )}
      </form.Field>
      <form.Field name="applyCategory">
        {(t) => (
          <BatchToggleField
            checked={t.state.value}
            label="Ubah kategori"
            onCheckedChange={t.handleChange}
          >
            <form.Field name="category">
              {(f) => {
                const err = getFirstFieldError(f.state.meta.errors, submitted)
                return (
                  <>
                    {categoryOptions.length > 0 ? (
                      <BatchSelectField
                        ariaLabel="Kategori menu"
                        value={f.state.value}
                        options={categoryOptions}
                        onChange={f.handleChange}
                      />
                    ) : (
                      <Input
                        name="batchCategory"
                        autoComplete="off"
                        placeholder="Contoh: Minuman…"
                        value={f.state.value}
                        onChange={(e) => f.handleChange(e.target.value)}
                      />
                    )}
                    {err && <FieldError>{err}</FieldError>}
                  </>
                )
              }}
            </form.Field>
          </BatchToggleField>
        )}
      </form.Field>
      <form.Field name="applyRequiresKitchen">
        {(t) => (
          <BatchToggleField
            checked={t.state.value}
            label="Ubah alur dapur"
            onCheckedChange={t.handleChange}
          >
            <form.Field name="requiresKitchen">
              {(f) => (
                <BatchSelectField
                  ariaLabel="Perlu masuk antrean dapur"
                  value={f.state.value}
                  options={KITCHEN_OPTIONS}
                  onChange={(v) => f.handleChange(v as 'yes' | 'no')}
                />
              )}
            </form.Field>
          </BatchToggleField>
        )}
      </form.Field>
      <form.Field name="applyMinStock">
        {(t) => (
          <BatchToggleField
            checked={t.state.value}
            label="Ubah batas stok minimum"
            onCheckedChange={t.handleChange}
          >
            <ProductMinStockInput form={form} submitted={submitted} />
          </BatchToggleField>
        )}
      </form.Field>
    </>
  )
}

function ProductMinStockInput({
  form,
  submitted
}: {
  form: ReturnType<typeof useProductBatchForm>
  submitted: boolean
}) {
  return (
    <form.Field name="minStockThreshold">
      {(f) => {
        const err = getFirstFieldError(f.state.meta.errors, submitted)
        return (
          <>
            <Input
              name="batchMinStockThreshold"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              autoComplete="off"
              placeholder="Contoh: 5…"
              value={f.state.value}
              onChange={(e) => f.handleChange(e.target.value)}
            />
            {err && <FieldError>{err}</FieldError>}
          </>
        )
      }}
    </form.Field>
  )
}

export function ProductBatchSheet({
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
  onSubmit: (patch: ProductPatch) => Promise<void>
}) {
  const categoriesQuery = useCategoriesQuery()
  const categoryOptions = (categoriesQuery.data ?? []).map((cat) => ({
    value: cat.name,
    label: cat.name
  }))
  const defaultCategory = categoryOptions[0]?.value ?? ''
  const form = useProductBatchForm(onSubmit, () => onOpenChange(false))

  useEffect(() => {
    if (!open) return
    form.reset({
      applyIsActive: false,
      isActive: 'active',
      applyCategory: false,
      category: defaultCategory,
      applyRequiresKitchen: false,
      requiresKitchen: 'yes',
      applyMinStock: false,
      minStockThreshold: '5'
    })
  }, [open, form, defaultCategory])

  const submitted = useStore(form.store, (s) => s.submissionAttempts > 0)

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      form={form}
      title={`Ubah ${selectedCount} menu sekaligus`}
      description="Centang hanya bagian yang ingin diperbarui. Kolom yang tidak dicentang tetap seperti semula."
      submitLabel={`Terapkan ke ${selectedCount} menu`}
      pending={pending}
    >
      <ProductBatchFields form={form} categoryOptions={categoryOptions} submitted={submitted} />
    </FormSheetFrame>
  )
}
