import { useState } from 'react'
import { PhoneField } from '@/components/layout/phone-input'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput
} from '@/components/ui/number-field'

export const StepperDanFormatOtomatis = () => {
  const [qty, setQty] = useState<number | null>(11)
  const [priceIdr, setPriceIdr] = useState<number | null>(15000)
  const [phone, setPhone] = useState('081234567890')

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-5">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="nf-qty">Jumlah porsi</FieldLabel>
          <NumberField id="nf-qty" value={qty} min={0} onValueChange={setQty}>
            <NumberFieldGroup>
              <NumberFieldInput placeholder="0…" />
              <NumberFieldDecrement />
              <NumberFieldIncrement />
            </NumberFieldGroup>
          </NumberField>
        </Field>
        <RupiahField
          id="nf-price"
          name="priceIdr"
          label="Harga per porsi"
          placeholder="0…"
          value={priceIdr}
          onValueChange={setPriceIdr}
        />
        <PhoneField
          id="nf-phone"
          name="phone"
          label="Nomor telepon"
          placeholder="0812-3456-7890…"
          value={phone}
          onValueChange={setPhone}
        />
      </FieldGroup>
    </div>
  )
}
