'use client'

import { useEffect } from 'react'
import { useForm, useStore } from '@tanstack/react-form'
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { productFormSchema } from '@/shared/catalog-schemas'
import { getDefaultCategory } from '@/shared/constants'
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS, type ProductItemType } from '@/shared/enums'
import { PRODUCT_ITEM_TYPE_LABELS, PRODUCT_UNIT_LABELS } from '@/shared/format'
import type { ProductItem, ProductSavePayload } from '../types'
import { ProductCategoryField } from './product-category-field'
import { ProductImageField } from './product-image-field'
import { ProductOptionsField } from './product-options-field'
import { ProductPricingFields } from './product-pricing-fields'
import { ProductRecipeField } from './product-recipe-field'
import { ValidatedInput } from './validated-input'

function buildDefaults(editing: ProductItem | null, defaultItemType: ProductItemType) {
  const itemType = editing?.itemType ?? defaultItemType
  return {
    name: editing?.name ?? '',
    sku: editing?.sku ?? '',
    category: editing?.category ?? getDefaultCategory(itemType),
    imageUrl: editing?.imageUrl ?? '',
    itemType,
    unit: editing?.unit ?? (itemType === 'raw_material' ? 'gram' : 'pcs'),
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
  defaultItemType: ProductItemType,
  onSave: (payload: ProductSavePayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: buildDefaults(editing, defaultItemType),
    validators: { onSubmit: productFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField(
        FIELD_IDS.map(([name, id]) => ({ id, errors: formApi.getFieldMeta(name)?.errors ?? [] }))
      )
    },
    onSubmit: async ({ value }) => {
      const isRaw = value.itemType === 'raw_material'
      await onSave({
        name: value.name.trim(),
        sku: value.sku.trim() || null,
        category: value.category.trim(),
        imageUrl: value.imageUrl.trim() || null,
        itemType: value.itemType,
        unit: value.unit,
        requiresKitchen: isRaw ? false : value.requiresKitchen,
        sellPriceIdr: isRaw ? 0 : value.sellPriceIdr,
        costPriceIdr: value.costPriceIdr,
        ...(editing ? {} : { stockQty: value.stockQty }),
        minStockThreshold: value.minStockThreshold,
        maxStockThreshold: value.maxStockThreshold,
        ingredients: isRaw ? [] : value.ingredients,
        optionGroupIds: isRaw ? [] : value.optionGroupIds,
        isActive: value.isActive
      })
      onClose()
    }
  })
}

function ProductMetaFields({
  form,
  itemType
}: {
  form: ReturnType<typeof useProductForm>
  itemType: ProductItemType
}) {
  const isRaw = itemType === 'raw_material'
  return (
    <>
      <form.Field name="itemType">
        {(field) => (
          <Field>
            <FieldLabel>Jenis</FieldLabel>
            <ToggleGroup
              variant="outline"
              spacing={0}
              aria-label="Jenis"
              value={[field.state.value]}
              onValueChange={(next) => {
                const picked = next[0] as ProductItemType | undefined
                if (!picked || picked === field.state.value) return
                field.handleChange(picked)
                form.setFieldValue('category', getDefaultCategory(picked))
              }}
              className="w-full"
            >
              {PRODUCT_ITEM_TYPES.map((t) => (
                <ToggleGroupItem key={t} value={t} className="flex-1">
                  {PRODUCT_ITEM_TYPE_LABELS[t]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>
        )}
      </form.Field>
      <form.Field name="name">
        {(field) => (
          <ValidatedInput
            id="prod-name"
            name="name"
            label={isRaw ? 'Nama bahan' : 'Nama menu'}
            placeholder={isRaw ? 'Contoh: Susu UHT…' : 'Contoh: Kopi Susu…'}
            errors={field.state.meta.errors}
            value={field.state.value}
            onBlur={field.handleBlur}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <div className="grid grid-cols-1 gap-4">
        <form.Field name="category">
          {(field) => (
            <ProductCategoryField
              value={field.state.value}
              itemType={itemType}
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
              placeholder={isRaw ? 'BHN-01…' : 'KOPI-01…'}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          )}
        </form.Field>
      </div>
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
    </>
  )
}

export function ProductFormSheet({
  open,
  onOpenChange,
  editing,
  defaultItemType = 'finished_good',
  pending,
  onSave
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: ProductItem | null
  defaultItemType?: ProductItemType
  pending: boolean
  onSave: (payload: ProductSavePayload) => Promise<void>
}) {
  const form = useProductForm(editing, defaultItemType, onSave, () => onOpenChange(false))
  useEffect(() => {
    if (open) form.reset(buildDefaults(editing, defaultItemType))
  }, [defaultItemType, editing, form, open])
  const itemType = useStore(form.store, (s) => s.values.itemType)
  const hasRecipe = useStore(form.store, (s) => s.values.ingredients.length > 0)
  const isRaw = itemType === 'raw_material'

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={
        editing ? (isRaw ? 'Ubah bahan' : 'Ubah menu') : isRaw ? 'Tambah bahan' : 'Tambah menu'
      }
      description={
        isRaw
          ? 'Isi nama, satuan, harga modal, dan batas stok tipis.'
          : 'Isi nama, harga jual, dan batas stok tipis.'
      }
      submitLabel={isRaw ? 'Simpan Bahan' : 'Simpan Menu'}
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
      <ProductMetaFields form={form} itemType={itemType} />
      {!isRaw && (
        <form.Field name="optionGroupIds">
          {(field) => (
            <ProductOptionsField value={field.state.value} onChange={field.handleChange} />
          )}
        </form.Field>
      )}
      {!isRaw && (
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
        showInitialStock={!editing && (isRaw || !hasRecipe)}
        isRawMaterial={isRaw}
      />
    </FormSheetFrame>
  )
}
