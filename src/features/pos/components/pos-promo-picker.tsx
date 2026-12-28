'use client'

import { useMemo, useState } from 'react'
import { CheckCircleIcon, MagnifyingGlassIcon, TagIcon, XIcon } from '@phosphor-icons/react'
import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatIdr, PROMO_TYPE_LABELS } from '@/shared/format'
import type { PosPromoItem } from '../types'

function formatPromoValue(promo: PosPromoItem): string {
  return promo.promoType === 'percentage'
    ? `${promo.discountValue}%`
    : formatIdr(promo.discountValue)
}

function PromoOptionList({
  promos,
  selectedId,
  subtotalIdr,
  onSelect
}: {
  promos: readonly PosPromoItem[]
  selectedId: string | null
  subtotalIdr: number
  onSelect: (promo: PosPromoItem) => void
}) {
  if (promos.length === 0) {
    return (
      <DataEmptyState
        title="Promo tidak ditemukan"
        description="Coba kata kunci atau kode promo lain."
        className="p-5"
      />
    )
  }

  return (
    <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto scroll-contain">
      {promos.map((promo) => {
        const isSelected = promo.id === selectedId
        const missingIdr = Math.max(0, promo.minPurchaseIdr - subtotalIdr)
        const metaParts = [
          PROMO_TYPE_LABELS[promo.promoType],
          promo.code,
          promo.minPurchaseIdr > 0 ? `Min. ${formatIdr(promo.minPurchaseIdr)}` : 'Tanpa min.'
        ]
        return (
          <li key={promo.id}>
            <Button
              variant="ghost"
              type="button"
              onClick={() => onSelect(promo)}
              className="flex h-auto w-full shrink flex-col items-start justify-start gap-0.5 rounded-lg px-2.5 py-2 text-left font-normal whitespace-normal"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  {isSelected && (
                    <CheckCircleIcon
                      weight="duotone"
                      className="size-4 shrink-0 text-icon-primary"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate text-sm font-medium text-foreground">{promo.name}</span>
                </span>
                <Badge
                  variant="outline"
                  className="type-numeric shrink-0 border-brand-accent/30 bg-brand-accent/10 text-xs text-brand-accent"
                >
                  {formatPromoValue(promo)}
                </Badge>
              </div>
              <span className="type-numeric w-full truncate text-xs text-muted-foreground">
                {metaParts.join(' · ')}
                {missingIdr > 0 ? ` · Kurang ${formatIdr(missingIdr)}` : ''}
              </span>
            </Button>
          </li>
        )
      })}
    </ul>
  )
}

export function PosPromoPicker({
  promos,
  promoId,
  subtotalIdr,
  onSelect,
  onClear
}: {
  promos: readonly PosPromoItem[]
  promoId: string | null
  subtotalIdr: number
  onSelect: (id: string) => void
  onClear: () => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = useMemo(
    () => (promoId ? (promos.find((item) => item.id === promoId) ?? null) : null),
    [promoId, promos]
  )

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return promos
    return promos.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) || item.code.toLowerCase().includes(keyword)
    )
  }, [promos, query])

  const triggerLabel = selected
    ? selected.name
    : promos.length === 0
      ? 'Belum ada promo aktif'
      : 'Promo…'

  return (
    <div className="flex items-center gap-1.5">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setQuery('')
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              disabled={promos.length === 0}
              aria-label="Pilih promo"
              className="min-w-0 flex-1 justify-start gap-2 font-normal"
            />
          }
        >
          <TagIcon
            weight="duotone"
            className={selected ? 'size-4 shrink-0 text-brand-accent' : 'size-4 shrink-0'}
            aria-hidden="true"
          />
          <span className="truncate text-sm">{triggerLabel}</span>
          {selected && (
            <Badge
              variant="outline"
              className="type-numeric ml-auto shrink-0 border-brand-accent/30 bg-brand-accent/10 text-xs text-brand-accent"
            >
              {formatPromoValue(selected)}
            </Badge>
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-3">
          <div className="flex flex-col gap-2.5">
            <InputGroup>
              <InputGroupAddon align="inline-start">
                <MagnifyingGlassIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                name="pos-promo-search"
                autoComplete="off"
                placeholder="Cari nama atau kode promo…"
                aria-label="Cari promo"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </InputGroup>
            <PromoOptionList
              promos={filtered}
              selectedId={promoId}
              subtotalIdr={subtotalIdr}
              onSelect={(promo) => {
                onSelect(promo.id)
                setQuery('')
                setOpen(false)
              }}
            />
          </div>
        </PopoverContent>
      </Popover>
      {selected && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Hapus pilihan promo"
          onClick={onClear}
        >
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}
