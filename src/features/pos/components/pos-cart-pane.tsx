'use client'

import { MinusIcon, PlusIcon, ShoppingCartSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import type { PosOrderType, PosPaymentMethod } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import type { PosCartLine, PosCustomerItem, PosPromoItem } from '../types'
import { PosCheckoutForm } from './pos-checkout-form'

function PosCartItemsList({
  lines,
  onChangeQty,
  onRemoveLine
}: {
  lines: readonly PosCartLine[]
  onChangeQty: (productId: string, delta: number) => void
  onRemoveLine: (productId: string) => void
}) {
  if (lines.length === 0) {
    return (
      <div className="flex h-full min-h-36 flex-col items-center justify-center gap-1.5 text-center">
        <p className="text-sm font-medium text-foreground">Keranjang masih kosong</p>
        <p className="max-w-xs text-xs text-muted-foreground">
          Pilih barang dari daftar di sebelah kiri untuk mulai mencatat pesanan.
        </p>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {lines.map(({ product, qty }) => (
        <li
          key={product.id}
          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-popover p-3"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
            <p className="type-numeric text-xs text-muted-foreground">
              {formatIdr(product.sellPriceIdr)} · Subtotal {formatIdr(product.sellPriceIdr * qty)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              aria-label={`Kurangi ${product.name}`}
              onClick={() => onChangeQty(product.id, -1)}
            >
              <MinusIcon aria-hidden="true" />
            </Button>
            <span className="type-numeric w-7 text-center text-sm font-semibold text-foreground">
              {qty}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={qty >= product.stockQty}
              aria-label={`Tambah ${product.name}`}
              onClick={() => onChangeQty(product.id, 1)}
            >
              <PlusIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Hapus ${product.name}`}
              onClick={() => onRemoveLine(product.id)}
              className="text-muted-foreground hover:text-destructive"
            >
              <TrashIcon aria-hidden="true" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function PosCartPane({
  lines,
  customers,
  promos,
  orderType,
  customerId,
  promoId,
  paymentMethod,
  amountPaidIdr,
  notes,
  subtotalIdr,
  discountIdr,
  totalIdr,
  canTransact,
  pending,
  onChangeQty,
  onRemoveLine,
  onClearCart,
  onOrderTypeChange,
  onCustomerChange,
  onPromoChange,
  onPaymentMethodChange,
  onAmountPaidChange,
  onNotesChange,
  onCheckout
}: {
  lines: readonly PosCartLine[]
  customers: readonly PosCustomerItem[]
  promos: readonly PosPromoItem[]
  orderType: PosOrderType
  customerId: string | null
  promoId: string | null
  paymentMethod: PosPaymentMethod
  amountPaidIdr: number
  notes: string
  subtotalIdr: number
  discountIdr: number
  totalIdr: number
  canTransact: boolean
  pending: boolean
  onChangeQty: (productId: string, delta: number) => void
  onRemoveLine: (productId: string) => void
  onClearCart: () => void
  onOrderTypeChange: (next: PosOrderType) => void
  onCustomerChange: (next: string | null) => void
  onPromoChange: (next: string | null) => void
  onPaymentMethodChange: (next: PosPaymentMethod) => void
  onAmountPaidChange: (next: number) => void
  onNotesChange: (next: string) => void
  onCheckout: () => void
}) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-card/50">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <ShoppingCartSimpleIcon
            weight="duotone"
            className="size-5 text-primary"
            aria-hidden="true"
          />
          <h2 className="font-heading text-base font-bold text-foreground">Keranjang</h2>
        </div>
        {lines.length > 0 && (
          <Button type="button" variant="ghost" size="xs" onClick={onClearCart}>
            Kosongkan
          </Button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 scroll-contain">
        <PosCartItemsList lines={lines} onChangeQty={onChangeQty} onRemoveLine={onRemoveLine} />
      </div>

      <PosCheckoutForm
        hasItems={lines.length > 0}
        customers={customers}
        promos={promos}
        orderType={orderType}
        customerId={customerId}
        promoId={promoId}
        paymentMethod={paymentMethod}
        amountPaidIdr={amountPaidIdr}
        notes={notes}
        subtotalIdr={subtotalIdr}
        discountIdr={discountIdr}
        totalIdr={totalIdr}
        canTransact={canTransact}
        pending={pending}
        onOrderTypeChange={onOrderTypeChange}
        onCustomerChange={onCustomerChange}
        onPromoChange={onPromoChange}
        onPaymentMethodChange={onPaymentMethodChange}
        onAmountPaidChange={onAmountPaidChange}
        onNotesChange={onNotesChange}
        onCheckout={onCheckout}
      />
    </div>
  )
}
