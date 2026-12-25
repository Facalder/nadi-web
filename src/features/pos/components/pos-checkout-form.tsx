'use client'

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
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  POS_ORDER_TYPES,
  POS_PAYMENT_METHODS,
  type PosOrderType,
  type PosPaymentMethod
} from '@/shared/enums'
import { formatIdr, ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS } from '@/shared/format'
import type { PosCustomerItem, PosPromoItem } from '../types'

const NONE_VALUE = '__none__'

type PosCheckoutFormProps = {
  hasItems: boolean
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
  onOrderTypeChange: (next: PosOrderType) => void
  onCustomerChange: (next: string | null) => void
  onPromoChange: (next: string | null) => void
  onPaymentMethodChange: (next: PosPaymentMethod) => void
  onAmountPaidChange: (next: number) => void
  onNotesChange: (next: string) => void
  onCheckout: () => void
}

function CashPaymentInput({
  amountPaidIdr,
  totalIdr,
  onChange
}: {
  amountPaidIdr: number
  totalIdr: number
  onChange: (amount: number) => void
}) {
  const presets = Array.from(
    new Set([
      totalIdr,
      Math.ceil(totalIdr / 10000) * 10000,
      Math.ceil(totalIdr / 50000) * 50000,
      100000
    ])
  )
    .filter((v) => v >= totalIdr && v > 0)
    .slice(0, 4)

  return (
    <div className="flex flex-col gap-2">
      <Input
        type="number"
        name="pos-amount-paid"
        min={0}
        inputMode="numeric"
        autoComplete="off"
        aria-label="Uang diterima tunai"
        placeholder="Uang diterima (Rp)…"
        value={amountPaidIdr}
        onChange={(e) => onChange(Number(e.target.value || 0))}
        className="type-numeric h-10"
      />
      <div className="flex flex-wrap gap-1.5">
        {presets.map((amount, index) => (
          <Button
            key={amount}
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onChange(amount)}
            className="type-numeric"
          >
            {index === 0 ? 'Uang Pas' : formatIdr(amount)}
          </Button>
        ))}
      </div>
    </div>
  )
}

function PosCheckoutTotals({
  subtotalIdr,
  discountIdr,
  totalIdr,
  paymentMethod,
  hasItems,
  insufficient,
  changeIdr
}: {
  subtotalIdr: number
  discountIdr: number
  totalIdr: number
  paymentMethod: PosPaymentMethod
  hasItems: boolean
  insufficient: boolean
  changeIdr: number
}) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <div className="flex justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span className="type-numeric">{formatIdr(subtotalIdr)}</span>
      </div>
      {discountIdr > 0 && (
        <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
          <span>Diskon</span>
          <span className="type-numeric">-{formatIdr(discountIdr)}</span>
        </div>
      )}
      <div className="flex justify-between text-base font-bold text-foreground">
        <span>Total</span>
        <span className="type-numeric">{formatIdr(totalIdr)}</span>
      </div>
      {paymentMethod === 'cash' && hasItems && (
        <div className="flex justify-between text-xs">
          <span className={insufficient ? 'text-destructive' : 'text-muted-foreground'}>
            {insufficient ? 'Kurang bayar' : 'Kembalian'}
          </span>
          <span
            className={
              insufficient
                ? 'type-numeric font-semibold text-destructive'
                : 'type-numeric font-semibold text-foreground'
            }
          >
            {formatIdr(Math.abs(changeIdr))}
          </span>
        </div>
      )}
    </div>
  )
}

function CustomerAndPromoSelects({
  customers,
  promos,
  customerId,
  promoId,
  onCustomerChange,
  onPromoChange
}: Pick<
  PosCheckoutFormProps,
  'customers' | 'promos' | 'customerId' | 'promoId' | 'onCustomerChange' | 'onPromoChange'
>) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Select
        disabled={customers.length === 0}
        value={customerId ?? NONE_VALUE}
        onValueChange={(v) => onCustomerChange(v === NONE_VALUE || !v ? null : v)}
      >
        <SelectTrigger aria-label="Pilih pelanggan" className="h-9 w-full">
          <SelectValue placeholder="Pelanggan umum…" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={NONE_VALUE}>Pelanggan umum</SelectItem>
            {customers.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.fullName}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select
        disabled={promos.length === 0}
        value={promoId ?? NONE_VALUE}
        onValueChange={(v) => onPromoChange(v === NONE_VALUE || !v ? null : v)}
      >
        <SelectTrigger aria-label="Pilih promo" className="h-9 w-full">
          <SelectValue placeholder="Tanpa promo…" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={NONE_VALUE}>Tanpa promo</SelectItem>
            {promos.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} ({p.code})
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

export function PosCheckoutForm(props: PosCheckoutFormProps) {
  const effectivePaid = props.paymentMethod === 'cash' ? props.amountPaidIdr : props.totalIdr
  const changeIdr = effectivePaid - props.totalIdr
  const insufficient = props.hasItems && effectivePaid < props.totalIdr

  return (
    <div className="flex flex-col gap-3 border-t border-border bg-popover p-4">
      <Tabs
        value={props.orderType}
        onValueChange={(v) => props.onOrderTypeChange(v as PosOrderType)}
      >
        <TabsList aria-label="Tipe pesanan" className="w-full">
          {POS_ORDER_TYPES.map((type) => (
            <TabsTrigger key={type} value={type} className="min-h-8 px-2 text-xs">
              {ORDER_TYPE_LABELS[type]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <CustomerAndPromoSelects
        customers={props.customers}
        promos={props.promos}
        customerId={props.customerId}
        promoId={props.promoId}
        onCustomerChange={props.onCustomerChange}
        onPromoChange={props.onPromoChange}
      />
      <Tabs
        value={props.paymentMethod}
        onValueChange={(v) => props.onPaymentMethodChange(v as PosPaymentMethod)}
      >
        <TabsList aria-label="Metode pembayaran" className="w-full">
          {POS_PAYMENT_METHODS.map((method) => (
            <TabsTrigger key={method} value={method} className="min-h-8 px-2 text-xs">
              {PAYMENT_METHOD_LABELS[method]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {props.paymentMethod === 'cash' && props.hasItems && (
        <CashPaymentInput
          amountPaidIdr={props.amountPaidIdr}
          totalIdr={props.totalIdr}
          onChange={props.onAmountPaidChange}
        />
      )}
      <Input
        type="text"
        name="pos-order-notes"
        autoComplete="off"
        aria-label="Catatan pesanan"
        placeholder="Catatan pesanan (opsional)…"
        value={props.notes}
        onChange={(e) => props.onNotesChange(e.target.value)}
        className="h-9"
      />
      <Separator />
      <PosCheckoutTotals
        subtotalIdr={props.subtotalIdr}
        discountIdr={props.discountIdr}
        totalIdr={props.totalIdr}
        paymentMethod={props.paymentMethod}
        hasItems={props.hasItems}
        insufficient={insufficient}
        changeIdr={changeIdr}
      />
      <Button
        type="button"
        disabled={!props.canTransact || !props.hasItems || insufficient || props.pending}
        onClick={props.onCheckout}
        className="w-full"
      >
        {props.pending
          ? 'Memproses…'
          : !props.hasItems
            ? 'Pilih Barang Dulu'
            : `Bayar ${formatIdr(props.totalIdr)}`}
      </Button>
    </div>
  )
}
