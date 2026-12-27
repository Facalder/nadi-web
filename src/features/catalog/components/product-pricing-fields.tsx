'use client'

import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { RupiahField } from '@/components/layout/rupiah-input'
import { getFirstFieldError } from '@/lib/form-helpers'

type NumericFieldApi = {
  Field: <T extends string>(props: {
    name: T
    children: (field: {
      state: { value: unknown; meta: { errors: readonly unknown[] } }
      handleChange: (val: never) => void
    }) => React.ReactNode
  }) => React.ReactNode
}

function NumberField({
  form,
  name,
  id,
  label,
  placeholder,
  nullable = false
}: {
  form: NumericFieldApi
  name: string
  id: string
  label: string
  placeholder: string
  nullable?: boolean
}) {
  const emptyValue = nullable ? null : 0
  return (
    <form.Field name={name}>
      {(field) => (
        <NumberStepperField
          id={id}
          name={name}
          label={label}
          min={0}
          placeholder={placeholder}
          error={getFirstFieldError(field.state.meta.errors, true)}
          value={nullable && field.state.value === null ? null : Number(field.state.value ?? 0)}
          onValueChange={(next) => field.handleChange((next ?? emptyValue) as never)}
        />
      )}
    </form.Field>
  )
}

function MoneyField({
  form,
  name,
  id,
  label,
  placeholder
}: {
  form: NumericFieldApi
  name: string
  id: string
  label: string
  placeholder: string
}) {
  return (
    <form.Field name={name}>
      {(field) => (
        <RupiahField
          id={id}
          name={name}
          label={label}
          placeholder={placeholder}
          error={getFirstFieldError(field.state.meta.errors, true)}
          value={Number(field.state.value ?? 0)}
          onValueChange={(next) => field.handleChange((next ?? 0) as never)}
        />
      )}
    </form.Field>
  )
}

export function ProductPricingFields({
  form,
  showInitialStock,
  isRawMaterial = false
}: {
  form: NumericFieldApi
  showInitialStock: boolean
  isRawMaterial?: boolean
}) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4">
        {!isRawMaterial && (
          <MoneyField
            form={form}
            name="sellPriceIdr"
            id="prod-sell"
            label="Harga jual"
            placeholder="18.000…"
          />
        )}
        <MoneyField
          form={form}
          name="costPriceIdr"
          id="prod-cost"
          label="Harga modal"
          placeholder="9.000…"
        />
      </div>
      <div className="grid grid-cols-1 gap-4">
        {showInitialStock && (
          <NumberField
            form={form}
            name="stockQty"
            id="prod-stock"
            label="Stok awal"
            placeholder="25…"
          />
        )}
        <NumberField
          form={form}
          name="minStockThreshold"
          id="prod-min"
          label="Batas stok tipis"
          placeholder="5…"
        />
        <NumberField
          form={form}
          name="maxStockThreshold"
          id="prod-max"
          label="Stok maksimum (opsional)"
          placeholder="100…"
          nullable
        />
      </div>
      {!isRawMaterial && (
        <form.Field name="requiresKitchen">
          {(field) => (
            <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
              <Checkbox
                checked={Boolean(field.state.value)}
                onCheckedChange={(c) => field.handleChange(Boolean(c) as never)}
              />
              <span>Perlu masuk antrean dapur setelah dipesan</span>
            </Label>
          )}
        </form.Field>
      )}
      <form.Field name="isActive">
        {(field) => (
          <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
            <Checkbox
              checked={Boolean(field.state.value)}
              onCheckedChange={(c) => field.handleChange(Boolean(c) as never)}
            />
            <span>{isRawMaterial ? 'Aktif dipakai di resep' : 'Aktif dijual di kasir'}</span>
          </Label>
        )}
      </form.Field>
    </>
  )
}
