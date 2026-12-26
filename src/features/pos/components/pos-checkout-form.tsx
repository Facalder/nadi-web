'use client'

import { PauseCircleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SERVICE_ORDER_TYPES, type PosOrderType } from '@/shared/enums'
import { formatIdr, ORDER_TYPE_LABELS } from '@/shared/format'
import { describeShortage, type StockShortage } from '@/shared/pos-stock'
import type { PosCart } from '../hooks/use-pos-cart'
import type { PosCustomerItem, PosPromoItem } from '../types'
import { PosCustomerPicker } from './pos-customer-picker'

const NONE_VALUE = '__none__'

function PosCheckoutBreakdown({ cart }: { cart: PosCart }) {
  if (cart.discountIdr <= 0 && cart.serviceIdr <= 0 && cart.taxIdr <= 0) return null
  return (
    <div className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
      <div className="flex justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span className="type-numeric">{formatIdr(cart.subtotalIdr)}</span>
      </div>
      {cart.discountIdr > 0 && (
        <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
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
    <div className="sticky bottom-0 -mx-3 -mb-3 flex items-center gap-2 bg-popover p-3 pt-2 lg:static lg:m-0 lg:p-0">
      <Button
        type="button"
        variant="outline"
        disabled={!hasItems || busy}
        onClick={props.onHold}
        className="gap-1.5"
      >
        <PauseCircleIcon aria-hidden="true" />
        <span>Tahan</span>
      </Button>
      <Button
        type="button"
        disabled={!props.canTransact || !hasItems || busy || overLimit}
        onClick={props.onOpenPayment}
        className="flex-1"
      >
        {payLabel(cart, props.checking)}
      </Button>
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

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-popover p-3 inset-shadow-ui-surface">
      <Tabs value={cart.orderType} onValueChange={(v) => cart.setOrderType(v as PosOrderType)}>
        <TabsList aria-label="Tipe pesanan" className="w-full">
          {SERVICE_ORDER_TYPES.map((type) => (
            <TabsTrigger
              key={type}
              value={type}
              className="min-h-9 min-w-0 flex-auto shrink px-1 text-xs leading-tight whitespace-normal"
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
      </div>

      <div className="grid grid-cols-1 gap-2">
        <Select
          disabled={promos.length === 0}
          value={cart.promoId ?? NONE_VALUE}
          onValueChange={(v) => cart.setPromoId(v === NONE_VALUE || !v ? null : v)}
        >
          <SelectTrigger aria-label="Pilih promo" className="w-full">
            <SelectValue placeholder="Tanpa promo…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={NONE_VALUE}>Tanpa promo</SelectItem>
              {promos.map((promo) => (
                <SelectItem key={promo.id} value={promo.id}>
                  {promo.name} ({promo.code})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <Input
          type="text"
          name="pos-order-notes"
          autoComplete="off"
          aria-label="Catatan pesanan"
          placeholder="Catatan pesanan…"
          value={cart.notes}
          onChange={(e) => cart.setNotes(e.target.value)}
        />
      </div>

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
