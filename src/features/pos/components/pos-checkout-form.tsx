'use client'

import { useState } from 'react'
import {
  CaretDownIcon,
  CaretUpIcon,
  NoteIcon,
  PauseCircleIcon,
  WarningCircleIcon
} from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SERVICE_ORDER_TYPES, type PosOrderType } from '@/shared/enums'
import { formatIdr, ORDER_TYPE_LABELS } from '@/shared/format'
import { describeShortage, type StockShortage } from '@/shared/pos-stock'
import type { PosCart } from '../hooks/use-pos-cart'
import type { PosCustomerItem, PosPromoItem } from '../types'
import { PosCustomerPicker } from './pos-customer-picker'
import { PosPromoPicker } from './pos-promo-picker'

function PosCheckoutBreakdown({ cart }: { cart: PosCart }) {
  if (cart.discountIdr <= 0 && cart.serviceIdr <= 0 && cart.taxIdr <= 0) return null
  return (
    <div className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
      <div className="flex justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span className="type-numeric">{formatIdr(cart.subtotalIdr)}</span>
      </div>
      {cart.discountIdr > 0 && (
        <div className="flex justify-between text-success">
          <span>Diskon</span>
          <span className="type-numeric">-{formatIdr(cart.discountIdr)}</span>
        </div>
      )}
      {cart.serviceIdr > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Biaya layanan</span>
          <span className="type-numeric">{formatIdr(cart.serviceIdr)}</span>
        </div>
      )}
      {cart.taxIdr > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Pajak</span>
          <span className="type-numeric">{formatIdr(cart.taxIdr)}</span>
        </div>
      )}
      <div className="flex justify-between text-base font-bold text-foreground">
        <span>Total</span>
        <span className="type-numeric">{formatIdr(cart.totalIdr)}</span>
      </div>
    </div>
  )
}

function StockShortageAlert({ shortages }: { shortages: readonly StockShortage[] }) {
  if (shortages.length === 0) return null
  return (
    <Alert variant="destructive">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Stok tidak cukup</AlertTitle>
      <AlertDescription>
        <ul>
          {shortages.map((shortage) => (
            <li key={shortage.productId}>{describeShortage(shortage)}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}

function payLabel(cart: PosCart, checking: boolean): string {
  if (cart.lines.length === 0) return 'Pilih Menu Dulu'
  if (cart.shortProductIds.length > 0) return 'Stok Tidak Cukup'
  if (checking) return 'Memeriksa Stok…'
  return `Bayar ${formatIdr(cart.totalIdr)}`
}

function PosPayActions(props: {
  cart: PosCart
  canTransact: boolean
  busy: boolean
  checking: boolean
  onHold: () => void
  onOpenPayment: () => void
}) {
  const { cart, busy } = props
  const hasItems = cart.lines.length > 0
  const overLimit = cart.shortProductIds.length > 0

  return (
    <div className="sticky bottom-0 -mx-3.5 -mb-3.5 flex items-center gap-2 bg-[var(--surface-footer)] p-3.5 pt-2 lg:static lg:m-0 lg:p-0 lg:pt-0.5">
      <Button
        type="button"
        variant="outline"
        disabled={!hasItems || busy}
        onClick={props.onHold}
        className="shrink-0 gap-1.5"
      >
        <PauseCircleIcon aria-hidden="true" />
        <span>Tahan</span>
      </Button>
      <Button
        type="button"
        disabled={!props.canTransact || !hasItems || busy || overLimit}
        onClick={props.onOpenPayment}
        className="min-w-0 flex-1"
      >
        {payLabel(cart, props.checking)}
      </Button>
    </div>
  )
}

function PosCheckoutExtras({ cart, promos }: { cart: PosCart; promos: readonly PosPromoItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-2">
      <PosPromoPicker
        promos={promos}
        promoId={cart.promoId}
        subtotalIdr={cart.subtotalIdr}
        onSelect={(id) => cart.setPromoId(id)}
        onClear={() => cart.setPromoId(null)}
      />
      <InputGroup>
        <InputGroupAddon align="inline-start">
          <NoteIcon weight="duotone" aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          name="pos-order-notes"
          autoComplete="off"
          aria-label="Catatan pesanan"
          placeholder="Catatan pesanan…"
          value={cart.notes}
          onChange={(e) => cart.setNotes(e.target.value)}
        />
      </InputGroup>
    </div>
  )
}

export function PosCheckoutForm(props: {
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
  onHold: () => void
  onOpenPayment: () => void
}) {
  const { cart, promos, canTransact, pending } = props
  const [extrasOpen, setExtrasOpen] = useState(false)
  const hasPromo = Boolean(cart.promoId)
  const hasNotes = cart.notes.trim().length > 0
  const showExtras = extrasOpen || hasPromo || hasNotes

  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t border-border bg-[var(--surface-footer)] p-3.5">
      <Tabs value={cart.orderType} onValueChange={(v) => cart.setOrderType(v as PosOrderType)}>
        <TabsList aria-label="Tipe pesanan" className="w-full bg-zinc-200/70 dark:bg-zinc-900">
          {SERVICE_ORDER_TYPES.map((type) => (
            <TabsTrigger
              key={type}
              value={type}
              className="min-h-9 min-w-0 flex-auto shrink px-2 text-xs leading-tight whitespace-normal"
            >
              {ORDER_TYPE_LABELS[type]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex items-center gap-2">
        {cart.orderType === 'dine_in' && (
          <Input
            type="text"
            name="pos-table-label"
            autoComplete="off"
            aria-label="Nomor meja (opsional)"
            placeholder="No. meja…"
            maxLength={20}
            value={cart.tableLabel}
            onChange={(e) => cart.setTableLabel(e.target.value)}
            className="w-28 shrink-0"
          />
        )}
        <div className="min-w-0 flex-1">
          <PosCustomerPicker
            canReadCustomers={props.canReadCustomers}
            customerId={cart.customerId}
            customerName={cart.customerName}
            canManageCustomers={props.canManageCustomers}
            createPending={props.createCustomerPending}
            onSelectRegistered={cart.selectRegisteredCustomer}
            onSetGuestName={cart.setGuestName}
            onClear={cart.clearCustomer}
            onCreateCustomer={props.onCreateCustomer}
          />
        </div>
        <Button
          type="button"
          variant={showExtras ? 'secondary' : 'outline'}
          size="icon"
          aria-expanded={showExtras}
          aria-label="Promo dan catatan pesanan"
          className="shrink-0"
          onClick={() => setExtrasOpen((prev) => !prev)}
        >
          {showExtras ? <CaretUpIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
        </Button>
      </div>

      {showExtras && <PosCheckoutExtras cart={cart} promos={promos} />}

      <PosCheckoutBreakdown cart={cart} />
      <StockShortageAlert shortages={props.shortages} />

      <PosPayActions
        cart={cart}
        canTransact={canTransact}
        busy={pending || props.checking}
        checking={props.checking}
        onHold={props.onHold}
        onOpenPayment={props.onOpenPayment}
      />
    </div>
  )
}
