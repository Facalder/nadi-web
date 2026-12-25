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
import { productFormSchema } from '@/shared/catalog-schemas'
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS } from '@/shared/enums'
import { PRODUCT_ITEM_TYPE_LABELS, PRODUCT_UNIT_LABELS } from '@/shared/format'
import type { ProductItem, ProductSavePayload } from '../types'
import { ProductImageField } from './product-image-field'
import { ProductPricingFields } from './product-pricing-fields'

function buildDefaults(editing: ProductItem | null) {
  return {
    name: editing?.name ?? '',
    sku: editing?.sku ?? '',
    category: editing?.category ?? 'Umum',
    imageUrl: editing?.imageUrl ?? '',
    itemType: editing?.itemType ?? ('finished_good' as 'finished_good' | 'raw_material'),
    unit: editing?.unit ?? ('pcs' as (typeof PRODUCT_UNITS)[number]),
    requiresKitchen: editing?.requiresKitchen ?? false,
    sellPriceIdr: editing?.sellPriceIdr ?? 0,
    costPriceIdr: editing?.costPriceIdr ?? 0,
    stockQty: editing?.stockQty ?? 0,
    minStockThreshold: editing?.minStockThreshold ?? 5,
    isActive: editing?.isActive ?? true
  }
}

function useProductForm(
  editing: ProductItem | null,
  onSave: (payload: ProductSavePayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: buildDefaults(editing),
    validators: { onSubmit: productFormSchema },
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
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="prod-name">Nama barang</FieldLabel>
              <Input
                id="prod-name"
                name="name"
                autoComplete="off"
                placeholder="Contoh: Kopi Susu…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field name="category">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="prod-category">Kategori</FieldLabel>
              <Input
                id="prod-category"
                name="category"
                autoComplete="off"
                placeholder="Minuman…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="sku">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="prod-sku">Kode barang</FieldLabel>
              <Input
                id="prod-sku"
                name="sku"
                autoComplete="off"
                placeholder="KOPI-01…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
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
                <SelectTrigger className="w-full">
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
                <SelectTrigger className="w-full">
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
      title={editing ? 'Ubah barang' : 'Tambah barang baru'}
      description="Isi nama, harga jual, dan batas stok tipis."
      submitLabel="Simpan Barang"
      pending={pending}
      size="lg"
      onSubmit={() => void form.handleSubmit()}
    >
      <form.Field name="imageUrl">
        {(field) => (
          <ProductImageField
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
      <ProductPricingFields form={form as never} isEditing={Boolean(editing)} />
    </FormSheetFrame>
  )
}
