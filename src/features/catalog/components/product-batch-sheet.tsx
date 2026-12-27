'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
import { z } from 'zod'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import type { ProductBatchActionInput } from '@/shared/batch-schemas'
import type { ProductItemType } from '@/shared/enums'
import { useCategoriesQuery } from '../hooks/use-categories'
import { BatchCategoryToggle, BatchSelectField, BatchToggleField } from './catalog-batch-sheets'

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

const RAW_STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif dipakai' },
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
  isRawMaterial,
  submitted
}: {
  form: ReturnType<typeof useProductBatchForm>
  categoryOptions: ReadonlyArray<{ value: string; label: string }>
  isRawMaterial: boolean
  submitted: boolean
}) {
  const noun = isRawMaterial ? 'bahan' : 'menu'
  return (
    <>
      <form.Field name="applyIsActive">
        {(t) => (
          <BatchToggleField
            checked={t.state.value}
            label={isRawMaterial ? 'Ubah status pemakaian' : 'Ubah status jual'}
            error={getFirstFieldError(t.state.meta.errors, submitted)}
            onCheckedChange={t.handleChange}
          >
            <form.Field name="isActive">
              {(f) => (
                <BatchSelectField
                  ariaLabel={isRawMaterial ? 'Status pemakaian' : 'Status jual'}
                  value={f.state.value}
                  options={isRawMaterial ? RAW_STATUS_OPTIONS : STATUS_OPTIONS}
                  onChange={(v) => f.handleChange(v as 'active' | 'inactive')}
                />
              )}
            </form.Field>
          </BatchToggleField>
        )}
      </form.Field>
      <form.Field name="applyCategory">
        {(t) => (
          <form.Field name="category">
            {(f) => (
              <BatchCategoryToggle
                checked={t.state.value}
                onCheckedChange={t.handleChange}
                value={f.state.value}
                onChange={f.handleChange}
                error={getFirstFieldError(f.state.meta.errors, submitted)}
                options={categoryOptions}
                ariaLabel={`Kategori ${noun}`}
                placeholder={isRawMaterial ? 'Contoh: Kemasan…' : 'Contoh: Minuman…'}
              />
            )}
          </form.Field>
        )}
      </form.Field>
      {!isRawMaterial && (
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
      )}
      <form.Field name="applyMinStock">
        {(t) => (
          <BatchToggleField
            checked={t.state.value}
            label="Ubah batas stok minimum"
            onCheckedChange={t.handleChange}
          >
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
          </BatchToggleField>
        )}
      </form.Field>
    </>
  )
}

export function ProductBatchSheet({
  open,
  onOpenChange,
  itemType = 'finished_good',
  selectedCount,
  pending,
  onSubmit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  itemType?: ProductItemType
  selectedCount: number
  pending: boolean
  onSubmit: (patch: ProductPatch) => Promise<void>
}) {
  const isRawMaterial = itemType === 'raw_material'
  const noun = isRawMaterial ? 'bahan' : 'menu'
  const categoriesQuery = useCategoriesQuery(itemType)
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
      title={`Ubah ${selectedCount} ${noun} sekaligus`}
      description="Centang hanya bagian yang ingin diperbarui. Kolom yang tidak dicentang tetap seperti semula."
      submitLabel={`Terapkan ke ${selectedCount} ${noun}`}
      pending={pending}
    >
      <ProductBatchFields
        form={form}
        categoryOptions={categoryOptions}
        isRawMaterial={isRawMaterial}
        submitted={submitted}
      />
    </FormSheetFrame>
  )
}
