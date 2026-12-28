'use client'

import { useForm, useStore } from '@tanstack/react-form'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DialogBody, DialogFooter } from '@/components/ui/dialog'
import { FieldError, FieldGroup } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatNumberId } from '@/shared/format'
import {
  starterSeedEditFormSchema,
  type StarterSeedEditFormValue
} from '@/shared/starter-seed-schemas'
import type { EditFormProps } from './edit-proposal-forms'
import { readStarterSeedPayload, unitLabel } from './proposal-payload'

function toDefaultValues(item: EditFormProps['item']): StarterSeedEditFormValue {
  const parsed = readStarterSeedPayload(item.proposedPayload)
  return {
    businessLabel: parsed?.businessLabel ?? 'Usaha F&B',
    products: (parsed?.products ?? []).map((product) => ({ ...product, selected: true })),
    recipes: parsed?.recipes ?? [],
    suppliers: (parsed?.suppliers ?? []).map((supplier) => ({ ...supplier, selected: true }))
  }
}

function useStarterEditForm(item: EditFormProps['item'], onSave: EditFormProps['onSave']) {
  return useForm({
    defaultValues: toDefaultValues(item),
    validators: { onSubmit: starterSeedEditFormSchema },
    onSubmit: ({ value }) => {
      const products = value.products
        .filter((entry) => entry.selected)
        .map(({ selected: _selected, ...product }) => product)
      const keptSkus = new Set(products.map((product) => product.sku))
      const recipes = value.recipes.filter(
        (recipe) => keptSkus.has(recipe.productSku) && keptSkus.has(recipe.ingredientSku)
      )
      const suppliers = value.suppliers
        .filter((entry) => entry.selected)
        .map(({ selected: _selected, ...supplier }) => supplier)
      onSave({ businessLabel: value.businessLabel, products, recipes, suppliers })
    }
  })
}

type StarterFormApi = ReturnType<typeof useStarterEditForm>

function StarterMenuSection({
  form,
  items
}: {
  form: StarterFormApi
  items: Array<{ product: StarterSeedEditFormValue['products'][number]; index: number }>
}) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-foreground">Menu jual</p>
      {items.map(({ product, index }) => (
        <div key={product.sku} className="flex flex-col gap-2 border-b border-border pb-3">
          <form.Field name={`products[${index}].selected`}>
            {(field) => (
              <Label className="flex cursor-pointer items-center justify-between gap-2 text-sm font-medium">
                <span className="flex items-center gap-2.5">
                  <Checkbox
                    checked={field.state.value}
                    onCheckedChange={(checked) => field.handleChange(Boolean(checked))}
                  />
                  <span>{product.name}</span>
                </span>
                <Badge variant="secondary">{product.category}</Badge>
              </Label>
            )}
          </form.Field>
          {product.selected && (
            <form.Field name={`products[${index}].sellPriceIdr`}>
              {(field) => (
                <RupiahField
                  id={`starter-price-${index}`}
                  name={`starter-price-${index}`}
                  label="Harga jual"
                  placeholder="Harga jual…"
                  value={field.state.value}
                  error={getFirstFieldError(field.state.meta.errors, true)}
                  onValueChange={(next) => field.handleChange(next ?? 0)}
                />
              )}
            </form.Field>
          )}
        </div>
      ))}
    </div>
  )
}

function StarterChecklistSections({
  form,
  materials,
  suppliers
}: {
  form: StarterFormApi
  materials: Array<{ product: StarterSeedEditFormValue['products'][number]; index: number }>
  suppliers: StarterSeedEditFormValue['suppliers']
}) {
  return (
    <>
      {materials.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-foreground">Bahan baku & stok awal</p>
          {materials.map(({ product, index }) => (
            <form.Field key={product.sku} name={`products[${index}].selected`}>
              {(field) => (
                <Label className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-sm font-normal">
                  <span className="flex items-center gap-2.5">
                    <Checkbox
                      checked={field.state.value}
                      onCheckedChange={(checked) => field.handleChange(Boolean(checked))}
                    />
                    <span>{product.name}</span>
                  </span>
                  <span className="type-numeric text-xs text-muted-foreground">
                    {formatNumberId(product.stockQty)} {unitLabel(product.unit)}
                  </span>
                </Label>
              )}
            </form.Field>
          ))}
        </div>
      )}
      {suppliers.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-foreground">Pemasok contoh</p>
          {suppliers.map((supplier, index) => (
            <form.Field key={supplier.name} name={`suppliers[${index}].selected`}>
              {(field) => (
                <Label className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-sm font-normal">
                  <span className="flex items-center gap-2.5">
                    <Checkbox
                      checked={field.state.value}
                      onCheckedChange={(checked) => field.handleChange(Boolean(checked))}
                    />
                    <span>{supplier.name}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Kirim {supplier.leadTimeDays} hari
                  </span>
                </Label>
              )}
            </form.Field>
          ))}
        </div>
      )}
    </>
  )
}

export function StarterSeedEditForm({ item, pending, onCancel, onSave }: EditFormProps) {
  const form = useStarterEditForm(item, onSave)
  const values = useStore(form.store, (state) => state.values)
  const submitErrors = form.state.errorMap.onSubmit
  const formError = getFirstFieldError(
    Array.isArray(submitErrors) ? submitErrors : submitErrors ? [submitErrors] : [],
    true
  )
  const menus = values.products
    .map((product, index) => ({ product, index }))
    .filter(({ product }) => product.itemType === 'finished_good')
  const materials = values.products
    .map((product, index) => ({ product, index }))
    .filter(({ product }) => product.itemType === 'raw_material')

  return (
    <form
      method="POST"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <DialogBody>
        <FieldGroup>
          {formError && <FieldError>{formError}</FieldError>}
          <StarterMenuSection form={form} items={menus} />
          <StarterChecklistSections
            form={form}
            materials={materials}
            suppliers={values.suppliers}
          />
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan…' : 'Simpan dan Tambahkan'}
        </Button>
      </DialogFooter>
    </form>
  )
}
