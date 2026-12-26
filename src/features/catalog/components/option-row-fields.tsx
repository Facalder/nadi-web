'use client'

import { TrashIcon } from '@phosphor-icons/react'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item } from '@/components/ui/item'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { OptionGroupInput } from '@/shared/menu-options'
import type { ProductItem } from '../types'

const NO_INGREDIENT = '__none__'
type OptionRow = OptionGroupInput['options'][number]

function OptionIngredientFields({
  idPrefix,
  row,
  materials,
  onChange
}: {
  idPrefix: string
  row: OptionRow
  materials: readonly ProductItem[]
  onChange: (patch: Partial<OptionRow>) => void
}) {
  const material = materials.find((item) => item.id === row.ingredientId)
  return (
    <div className="grid grid-cols-1 gap-3">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-ingredient`}>Bahan terpakai</FieldLabel>
        <Select
          value={row.ingredientId ?? NO_INGREDIENT}
          onValueChange={(next) =>
            onChange(
              !next || next === NO_INGREDIENT
                ? { ingredientId: null, ingredientQty: null }
                : { ingredientId: next }
            )
          }
        >
          <SelectTrigger id={`${idPrefix}-ingredient`} className="w-full">
            <SelectValue placeholder="Pilih bahan…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={NO_INGREDIENT}>Tidak ada</SelectItem>
              {materials.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      {row.ingredientId && (
        <NumberStepperField
          id={`${idPrefix}-qty`}
          name={`${idPrefix}-qty`}
          label={`Jumlah${material ? ` (${material.unit})` : ''}`}
          min={1}
          placeholder="30…"
          value={row.ingredientQty}
          onValueChange={(next) => onChange({ ingredientQty: next })}
        />
      )}
    </div>
  )
}

export function OptionRowFields({
  index,
  row,
  materials,
  onChange,
  onRemove
}: {
  index: number
  row: OptionRow
  materials: readonly ProductItem[]
  onChange: (patch: Partial<OptionRow>) => void
  onRemove: () => void
}) {
  const idPrefix = `option-${index}`
  return (
    <Item variant="outline" render={<li />} className="flex-col items-stretch gap-3 p-3">
      <div className="grid grid-cols-1 gap-3">
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-name`}>Nama pilihan</FieldLabel>
          <Input
            id={`${idPrefix}-name`}
            name={`${idPrefix}-name`}
            autoComplete="off"
            maxLength={60}
            placeholder="Large…"
            value={row.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </Field>
        <RupiahField
          id={`${idPrefix}-price`}
          name={`${idPrefix}-price`}
          label="Tambahan harga"
          placeholder="5.000…"
          value={row.priceDeltaIdr}
          onValueChange={(next) => onChange({ priceDeltaIdr: next ?? 0 })}
        />
      </div>
      <OptionIngredientFields
        idPrefix={idPrefix}
        row={row}
        materials={materials}
        onChange={onChange}
      />
      <div className="flex items-center justify-between gap-3">
        <Field orientation="horizontal" className="w-auto">
          <Checkbox
            id={`${idPrefix}-active`}
            name={`${idPrefix}-active`}
            checked={row.isActive}
            onCheckedChange={(checked) => onChange({ isActive: checked })}
          />
          <FieldLabel htmlFor={`${idPrefix}-active`}>Tersedia di kasir</FieldLabel>
        </Field>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Hapus pilihan ${row.name || index + 1}`}
          onClick={onRemove}
        >
          <TrashIcon aria-hidden="true" />
        </Button>
      </div>
    </Item>
  )
}
