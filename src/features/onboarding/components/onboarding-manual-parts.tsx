'use client'

import type { RefObject } from 'react'
import { PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  formatRupiah,
  QUICK_UNIT_OPTIONS
} from '@/features/onboarding/components/onboarding-preview'
import type { QuickProductItem } from '@/features/onboarding/types'
import type { ProductUnit } from '@/shared/enums'
import { cn } from 'cn'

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
      <FieldLabel htmlFor="quick-name">Nama barang</FieldLabel>
      <Input
        ref={inputRef}
        id="quick-name"
        name="quickProductName"
        type="text"
        size="lg"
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
  const parsedPrice = Number(value)
  const showPricePreview = value.trim() !== '' && Number.isFinite(parsedPrice) && parsedPrice > 0
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor="quick-price">Harga (Rp)</FieldLabel>
      <Input
        ref={inputRef}
        id="quick-price"
        name="quickProductPrice"
        type="number"
        inputMode="numeric"
        min={0}
        size="lg"
        autoComplete="off"
        enterKeyHint="next"
        placeholder="20000…"
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? 'quick-price-error' : 'quick-price-preview'}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {error ? (
        <FieldError id="quick-price-error" className="ui-reveal-enter">
          {error}
        </FieldError>
      ) : (
        <FieldDescription id="quick-price-preview" className="type-numeric min-h-5 text-[13px]">
          {showPricePreview ? `= ${formatRupiah(Math.round(parsedPrice))}` : '\u00A0'}
        </FieldDescription>
      )}
    </Field>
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
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor="quick-stock">Stok</FieldLabel>
      <Input
        ref={inputRef}
        id="quick-stock"
        name="quickProductStock"
        type="number"
        inputMode="numeric"
        min={0}
        size="lg"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="10…"
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? 'quick-stock-error' : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {error && (
        <FieldError id="quick-stock-error" className="ui-reveal-enter">
          {error}
        </FieldError>
      )}
    </Field>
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
    <ul className="flex flex-col gap-2" aria-label="Barang awal ditambahkan">
      {items.map((item) => (
        <li
          key={item.id}
          className="ui-reveal-enter flex items-center justify-between gap-3 rounded-xl border border-border bg-popover px-3.5 py-2.5 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{item.name}</p>
            <p className="type-numeric text-[13px] text-muted-foreground">
              {formatRupiah(item.price)} · Stok {item.stock} {item.unit}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Ubah ${item.name}`}
              onClick={() => onEdit(item)}
            >
              <PencilSimpleIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Hapus ${item.name}`}
              onClick={() => onRemove(item.id)}
            >
              <TrashIcon aria-hidden="true" />
            </Button>
          </div>
        </li>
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
      <div role="radiogroup" aria-labelledby="quick-unit-label" className="flex flex-wrap gap-1.5">
        {QUICK_UNIT_OPTIONS.map((unit) => {
          const active = value === unit
          return (
            <button
              key={unit}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(unit)}
              className={cn(
                'h-8 rounded-md border px-2.5 text-[13px] transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-spring)] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:duration-75 active:scale-[0.98]',
                active
                  ? 'border-primary/60 bg-primary/[0.08] font-semibold text-primary dark:bg-primary/20 dark:text-[#7daeff]'
                  : 'border-border bg-popover text-foreground hover:border-foreground/20'
              )}
            >
              {unit}
            </button>
          )
        })}
      </div>
    </div>
  )
}
