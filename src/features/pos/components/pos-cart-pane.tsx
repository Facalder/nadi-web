'use client'

import { useState } from 'react'
import {
  MinusIcon,
  PencilSimpleIcon,
  PlusIcon,
  ShoppingCartSimpleIcon,
  TrashIcon
} from '@phosphor-icons/react'
import { OrderLineDetails } from '@/components/layout/order-line-details'
import { ConfirmActionDialog, DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Item } from '@/components/ui/item'
import { leaveThen } from '@/lib/motion'
import { formatIdr } from '@/shared/format'
import type { StockShortage } from '@/shared/pos-stock'
import type { PosCart } from '../hooks/use-pos-cart'
import type { PosCartLine, PosCustomerItem, PosPromoItem } from '../types'
import { PosCheckoutForm } from './pos-checkout-form'

function LineStockWarning({ cart, line }: { cart: PosCart; line: PosCartLine }) {
  if (!cart.shortProductIds.includes(line.product.id)) return null
  return (
    <FieldError className="text-xs font-medium">
      {line.product.availableQty > 0
        ? `Hanya sisa ${line.product.availableQty}. Kurangi jumlahnya.`
        : 'Stok habis. Hapus dari keranjang.'}
    </FieldError>
  )
}

const removeWithExit = (trigger: HTMLElement, remove: () => void) =>
  void leaveThen(trigger.closest('[data-cart-line]'), remove)

function PosCartItemsList({
  cart,
  onEditLine
}: {
  cart: PosCart
  onEditLine: (line: PosCartLine) => void
}) {
  const { lines } = cart
  if (lines.length === 0) {
    return (
      <DataEmptyState
        title="Keranjang masih kosong"
        description="Pilih menu dari katalog untuk mulai mencatat pesanan."
        className="min-h-40 py-8"
      />
    )
  }

  return (
    <ul className="flex flex-col gap-1.5">
      {lines.map((line) => (
        <Item
          key={line.key}
          variant="outline"
          size="sm"
          render={<li data-cart-line />}
          className="list-item-enter flex-col items-stretch gap-1 p-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug font-medium break-words text-foreground">
                {line.product.name}
              </p>
              <OrderLineDetails options={line.options} note={line.note} />
              <LineStockWarning cart={cart} line={line} />
            </div>
            <span className="type-numeric shrink-0 text-sm font-semibold text-foreground">
              {formatIdr(line.unitPriceIdr * line.qty)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Kurangi ${line.product.name}`}
                onClick={(event) => {
                  if (line.qty > 1) cart.changeQty(line.key, -1)
                  else removeWithExit(event.currentTarget, () => cart.removeLine(line.key))
                }}
              >
                <MinusIcon aria-hidden="true" />
              </Button>
              <span className="type-numeric w-7 text-center text-sm font-semibold text-foreground">
                {line.qty}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={(cart.cartQtyMap.get(line.product.id) ?? 0) >= line.product.availableQty}
                aria-label={`Tambah ${line.product.name}`}
                onClick={() => cart.changeQty(line.key, 1)}
              >
                <PlusIcon aria-hidden="true" />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Ubah pilihan dan catatan ${line.product.name}`}
                onClick={() => onEditLine(line)}
              >
                <PencilSimpleIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Hapus ${line.product.name}`}
                onClick={(event) =>
                  removeWithExit(event.currentTarget, () => cart.removeLine(line.key))
                }
                className="text-muted-foreground hover:text-destructive"
              >
                <TrashIcon aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Item>
      ))}
    </ul>
  )
}

export function PosCartPane(props: {
  cart: PosCart
  promos: readonly PosPromoItem[]
  canTransact: boolean
  canReadCustomers: boolean
  canManageCustomers: boolean
  createCustomerPending: boolean
  pending: boolean
  checking: boolean
  shortages: readonly StockShortage[]
  onCreateCustomer: (payload: { fullName: string; phone: string }) => Promise<PosCustomerItem>
  onEditLine: (line: PosCartLine) => void
  onHold: () => void
  onOpenPayment: () => void
}) {
  const { cart, pending } = props
  const [confirmingClear, setConfirmingClear] = useState(false)

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-card/50">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
        <div className="flex min-h-9 items-center gap-2">
          <ShoppingCartSimpleIcon
            weight="duotone"
            className="size-5 text-primary"
            aria-hidden="true"
          />
          <h2 className="font-heading text-base font-bold text-foreground">Keranjang</h2>
          {cart.totalItemsCount > 0 && (
            <Badge variant="secondary" className="type-numeric h-5 min-w-5 px-1.5">
              {cart.totalItemsCount}
            </Badge>
          )}
        </div>
        {cart.lines.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => setConfirmingClear(true)}
          >
            Kosongkan
          </Button>
        )}
      </div>

      <div className="shrink-0 px-3 py-2 scroll-contain lg:min-h-36 lg:flex-1 lg:overflow-y-auto">
        <PosCartItemsList cart={cart} onEditLine={props.onEditLine} />
      </div>

      <PosCheckoutForm
        cart={cart}
        promos={props.promos}
        canTransact={props.canTransact}
        canReadCustomers={props.canReadCustomers}
        canManageCustomers={props.canManageCustomers}
        createCustomerPending={props.createCustomerPending}
        pending={pending}
        checking={props.checking}
        shortages={props.shortages}
        onCreateCustomer={props.onCreateCustomer}
        onHold={props.onHold}
        onOpenPayment={props.onOpenPayment}
      />
      <ConfirmActionDialog
        open={confirmingClear}
        onOpenChange={setConfirmingClear}
        title="Kosongkan keranjang?"
        description="Semua menu, catatan, dan pilihan pelanggan pada pesanan ini akan dihapus."
        confirmLabel="Kosongkan Keranjang"
        destructive
        onConfirm={() => {
          cart.clearCart()
          setConfirmingClear(false)
        }}
      />
    </div>
  )
}
