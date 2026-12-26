'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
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
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { productFormSchema } from '@/shared/catalog-schemas'
import { DEFAULT_PRODUCT_CATEGORY } from '@/shared/constants'
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS } from '@/shared/enums'
import { PRODUCT_ITEM_TYPE_LABELS, PRODUCT_UNIT_LABELS } from '@/shared/format'
import type { ProductItem, ProductSavePayload } from '../types'
import { ProductCategoryField } from './product-category-field'
import { ProductImageField } from './product-image-field'
import { ProductRecipeField } from './product-recipe-field'
import { ProductOptionsField } from './product-options-field'
import { ProductPricingFields } from './product-pricing-fields'
import { ValidatedInput } from './validated-input'

function buildDefaults(editing: ProductItem | null) {
  return {
    name: editing?.name ?? '',
    sku: editing?.sku ?? '',
    category: editing?.category ?? DEFAULT_PRODUCT_CATEGORY,
    imageUrl: editing?.imageUrl ?? '',
    itemType: editing?.itemType ?? ('finished_good' as 'finished_good' | 'raw_material'),
    unit: editing?.unit ?? ('pcs' as (typeof PRODUCT_UNITS)[number]),
    requiresKitchen: editing?.requiresKitchen ?? false,
    sellPriceIdr: editing?.sellPriceIdr ?? 0,
    costPriceIdr: editing?.costPriceIdr ?? 0,
    stockQty: editing?.stockQty ?? 0,
    minStockThreshold: editing?.minStockThreshold ?? 5,
    maxStockThreshold: editing?.maxStockThreshold ?? null,
    ingredients: (editing?.ingredients ?? []).map(({ ingredientId, qtyRequired }) => ({
      ingredientId,
      qtyRequired
    })),
    optionGroupIds: editing?.optionGroupIds ?? [],
    isActive: editing?.isActive ?? true
  }
}

const FIELD_IDS = [
  ['imageUrl', 'prod-image-url'],
  ['name', 'prod-name'],
  ['category', 'prod-category'],
  ['sku', 'prod-sku'],
  ['sellPriceIdr', 'prod-sell'],
  ['costPriceIdr', 'prod-cost'],
  ['stockQty', 'prod-stock'],
  ['minStockThreshold', 'prod-min'],
  ['maxStockThreshold', 'prod-max']
] as const

function useProductForm(
  editing: ProductItem | null,
  onSave: (payload: ProductSavePayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: buildDefaults(editing),
    validators: { onSubmit: productFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField(
        FIELD_IDS.map(([name, id]) => ({ id, errors: formApi.getFieldMeta(name)?.errors ?? [] }))
      )
    },
    onSubmit: async ({ value }) => {
      await onSave({
        name: value.name.trim(),
        sku: value.sku.trim() || null,
        category: value.category.trim(),
        imageUrl: value.imageUrl.trim() || null,
        itemType: value.itemType,
        unit: value.unit,
        requiresKitchen: value.requiresKitchen,
        sellPriceIdr: value.sellPriceIdr,
        costPriceIdr: value.costPriceIdr,
        ...(editing ? {} : { stockQty: value.stockQty }),
        minStockThreshold: value.minStockThreshold,
        maxStockThreshold: value.maxStockThreshold,
        ingredients: value.itemType === 'raw_material' ? [] : value.ingredients,
        optionGroupIds: value.itemType === 'raw_material' ? [] : value.optionGroupIds,
        isActive: value.isActive
      })
      onClose()
    }
  })
}

function ProductMetaFields({ form }: { form: ReturnType<typeof useProductForm> }) {
  return (
    <>
      <form.Field name="name">
        {(field) => (
          <ValidatedInput
            id="prod-name"
            name="name"
            label="Nama menu atau bahan"
            placeholder="Contoh: Kopi Susu…"
            errors={field.state.meta.errors}
            value={field.state.value}
            onBlur={field.handleBlur}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field name="category">
          {(field) => (
            <ProductCategoryField
              value={field.state.value}
              error={getFirstFieldError(
                field.state.meta.errors,
                field.state.meta.isTouched || form.state.submissionAttempts > 0
              )}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
        <form.Field name="sku">
          {(field) => (
            <ValidatedInput
              label="Kode"
              errors={field.state.meta.errors}
              id="prod-sku"
              name="sku"
              placeholder="KOPI-01…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          )}
        </form.Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field name="itemType">
          {(field) => (
            <Field>
              <FieldLabel>Jenis</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
              >
                <SelectTrigger aria-label="Jenis" className="w-full">
                  <SelectValue>{PRODUCT_ITEM_TYPE_LABELS[field.state.value]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {PRODUCT_ITEM_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {PRODUCT_ITEM_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
        <form.Field name="unit">
          {(field) => (
            <Field>
              <FieldLabel>Satuan</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(v) => v && field.handleChange(v as typeof field.state.value)}
              >
                <SelectTrigger aria-label="Satuan" className="w-full">
                  <SelectValue>{PRODUCT_UNIT_LABELS[field.state.value]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {PRODUCT_UNITS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {PRODUCT_UNIT_LABELS[u]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
      </div>
    </>
  )
}

export function ProductFormSheet({
  open,
  onOpenChange,
  editing,
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: ProductItem | null
  pending: boolean
  onSave: (payload: ProductSavePayload) => Promise<void>
}) {
  const form = useProductForm(editing, onSave, () => onOpenChange(false))
  useEffect(() => {
    if (open) form.reset(buildDefaults(editing))
  }, [editing, form, open])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah menu atau bahan' : 'Tambah menu atau bahan'}
      description="Isi nama, harga jual, dan batas stok tipis."
      submitLabel="Simpan"
      pending={pending}
      size="lg"
      form={form}
    >
      <form.Field name="imageUrl">
        {(field) => (
          <ProductImageField
            key={editing?.id ?? 'new'}
            value={field.state.value}
            error={getFirstFieldError(
              field.state.meta.errors,
              field.state.meta.isTouched || form.state.submissionAttempts > 0
            )}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <ProductMetaFields form={form} />
      <form.Subscribe
        selector={(state) => ({
          isRawMaterial: state.values.itemType === 'raw_material',
          hasRecipe: state.values.ingredients.length > 0
        })}
      >
        {({ isRawMaterial, hasRecipe }) => (
          <>
            {!isRawMaterial && (
              <form.Field name="optionGroupIds">
                {(field) => (
                  <ProductOptionsField value={field.state.value} onChange={field.handleChange} />
                )}
              </form.Field>
            )}
            {!isRawMaterial && (
              <form.Field name="ingredients">
                {(field) => (
                  <ProductRecipeField
                    value={field.state.value}
                    error={getFirstFieldError(field.state.meta.errors, true)}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            )}
            <ProductPricingFields
              form={form as never}
              showInitialStock={!editing && (isRawMaterial || !hasRecipe)}
            />
          </>
        )}
      </form.Subscribe>
    </FormSheetFrame>
  )
}
