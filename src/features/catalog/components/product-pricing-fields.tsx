'use client'

import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type NumericFieldApi = {
  Field: <T extends string>(props: {
    name: T
    children: (field: {
      state: { value: unknown }
      handleChange: (val: never) => void
    }) => React.ReactNode
  }) => React.ReactNode
}

export function ProductPricingFields({
  form,
  isEditing
}: {
  form: NumericFieldApi
  isEditing: boolean
}) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field name="sellPriceIdr">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="prod-sell">Harga jual (Rp)</FieldLabel>
              <Input
                id="prod-sell"
                name="sellPriceIdr"
                type="number"
                min={0}
                autoComplete="off"
                placeholder="18000…"
                value={Number(field.state.value ?? 0)}
                onChange={(e) =>
                  field.handleChange((e.target.value === '' ? 0 : Number(e.target.value)) as never)
                }
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="costPriceIdr">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="prod-cost">Harga modal (Rp)</FieldLabel>
              <Input
                id="prod-cost"
                name="costPriceIdr"
                type="number"
                min={0}
                autoComplete="off"
                placeholder="9000…"
                value={Number(field.state.value ?? 0)}
                onChange={(e) =>
                  field.handleChange((e.target.value === '' ? 0 : Number(e.target.value)) as never)
                }
              />
            </Field>
          )}
        </form.Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!isEditing && (
          <form.Field name="stockQty">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="prod-stock">Stok awal</FieldLabel>
                <Input
                  id="prod-stock"
                  name="stockQty"
                  type="number"
                  min={0}
                  autoComplete="off"
                  placeholder="25…"
                  value={Number(field.state.value ?? 0)}
                  onChange={(e) =>
                    field.handleChange(
                      (e.target.value === '' ? 0 : Number(e.target.value)) as never
                    )
                  }
                />
              </Field>
            )}
          </form.Field>
        )}
        <form.Field name="minStockThreshold">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="prod-min">Batas stok tipis</FieldLabel>
              <Input
                id="prod-min"
                name="minStockThreshold"
                type="number"
                min={0}
                autoComplete="off"
                placeholder="5…"
                value={Number(field.state.value ?? 0)}
                onChange={(e) =>
                  field.handleChange((e.target.value === '' ? 0 : Number(e.target.value)) as never)
                }
              />
            </Field>
          )}
        </form.Field>
      </div>
      <form.Field name="requiresKitchen">
        {(field) => (
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox
              checked={Boolean(field.state.value)}
              onCheckedChange={(c) => field.handleChange(Boolean(c) as never)}
            />
            <span>Perlu masuk antrean dapur setelah dipesan</span>
          </label>
        )}
      </form.Field>
      <form.Field name="isActive">
        {(field) => (
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox
              checked={Boolean(field.state.value)}
              onCheckedChange={(c) => field.handleChange(Boolean(c) as never)}
            />
            <span>Aktif dijual di kasir</span>
          </label>
        )}
      </form.Field>
    </>
  )
}
