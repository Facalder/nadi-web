'use client'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { RefObject } from 'react'
import { PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item } from '@/components/ui/item'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { RupiahField } from '@/components/layout/rupiah-input'
import { QUICK_UNIT_OPTIONS } from '@/features/onboarding/components/onboarding-preview'
import type { QuickProductItem } from '@/features/onboarding/types'
import type { ProductUnit } from '@/shared/enums'
import { formatIdr } from '@/shared/format'

export function QuickNameField({
  inputRef,
  value,
  error,
  onChange,
  onBlur
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  error?: string
  onChange: (next: string) => void
  onBlur: () => void
}) {
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor="quick-name">Nama menu</FieldLabel>
      <Input
        ref={inputRef}
        id="quick-name"
        name="quickProductName"
        type="text"
        autoComplete="off"
        enterKeyHint="next"
        placeholder="Kopi susu…"
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? 'quick-name-error' : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {error && (
        <FieldError id="quick-name-error" className="ui-reveal-enter">
          {error}
        </FieldError>
      )}
    </Field>
  )
}

export function QuickPriceField({
  inputRef,
  value,
  error,
  onChange,
  onBlur
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  error?: string
  onChange: (next: string) => void
  onBlur: () => void
}) {
  return (
    <RupiahField
      ref={inputRef}
      id="quick-price"
      name="quickProductPrice"
      label="Harga"
      enterKeyHint="next"
      placeholder="20.000…"
      error={error}
      value={value === '' ? null : Number(value)}
      onValueChange={(next) => onChange(next === null ? '' : String(next))}
      onBlur={onBlur}
    />
  )
}

export function QuickStockField({
  inputRef,
  value,
  error,
  onChange,
  onBlur
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  error?: string
  onChange: (next: string) => void
  onBlur: () => void
}) {
  return (
    <NumberStepperField
      inputRef={inputRef}
      id="quick-stock"
      name="quickProductStock"
      label="Stok"
      min={0}
      enterKeyHint="done"
      placeholder="10…"
      error={error}
      value={value === '' ? null : Number(value)}
      onValueChange={(next) => onChange(next === null ? '' : String(next))}
      onBlur={onBlur}
    />
  )
}

export function QuickProductList({
  items,
  onEdit,
  onRemove
}: {
  items: QuickProductItem[]
  onEdit: (item: QuickProductItem) => void
  onRemove: (id: string) => void
}) {
  if (items.length === 0) {
    return null
  }
  return (
    <ul className="flex flex-col gap-2" aria-label="Menu awal ditambahkan">
      {items.map((item) => (
        <Item
          key={item.id}
          variant="outline"
          render={<li />}
          className="ui-reveal-enter justify-between gap-3 px-3.5 py-2.5"
        >
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{item.name}</p>
            <p className="type-numeric text-[13px] text-muted-foreground">
              {formatIdr(item.price)} · Stok {item.stock} {item.unit}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Ubah ${item.name}`}
              onClick={() => onEdit(item)}
            >
              <PencilSimpleIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Hapus ${item.name}`}
              onClick={() => onRemove(item.id)}
            >
              <TrashIcon aria-hidden="true" />
            </Button>
          </div>
        </Item>
      ))}
    </ul>
  )
}

export function UnitSelector({
  value,
  onChange
}: {
  value: ProductUnit
  onChange: (next: ProductUnit) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id="quick-unit-label" className="text-[13px] text-muted-foreground">
        Satuan:
      </span>
      <ToggleGroup
        variant="outline"
        size="sm"
        aria-labelledby="quick-unit-label"
        value={[value]}
        onValueChange={(next) => {
          const picked = next[0] as typeof value | undefined
          if (picked) onChange(picked)
        }}
        className="flex w-full flex-wrap gap-1.5"
      >
        {QUICK_UNIT_OPTIONS.map((unit) => (
          <ToggleGroupItem key={unit} value={unit}>
            {unit}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
