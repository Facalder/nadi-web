'use client'

import { CheckIcon, WarningIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { POS_PAYMENT_METHODS, type PosPaymentMethod } from '@/shared/enums'
import { formatIdr, ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS } from '@/shared/format'
import type { PosCart } from '../hooks/use-pos-cart'
import { CashKeypad } from './pos-cash-keypad'

function PaymentMethodBody({
  cart,
  isCash,
  cashBlockedByShift,
  canShift,
  insufficient,
  changeIdr,
  onOpenShift
}: {
  cart: PosCart
  isCash: boolean
  cashBlockedByShift: boolean
  canShift: boolean
  insufficient: boolean
  changeIdr: number
  onOpenShift: () => void
}) {
  if (cashBlockedByShift) {
    return (
      <Alert variant="warning" role="alert">
        <WarningIcon aria-hidden="true" />
        <AlertTitle>Shift kasir belum dibuka</AlertTitle>
        <AlertDescription>
          Buka shift kasir terlebih dahulu untuk menerima pembayaran tunai, atau pilih metode QRIS /
          Transfer / Kartu.
        </AlertDescription>
        {canShift && (
          <AlertAction>
            <Button type="button" variant="outline" onClick={onOpenShift}>
              Buka Shift Sekarang
            </Button>
          </AlertAction>
        )}
      </Alert>
    )
  }
  if (isCash) {
    return (
      <>
        <CashKeypad
          amountPaidIdr={cart.amountPaidIdr}
          totalIdr={cart.totalIdr}
          onChange={cart.setAmountPaidIdr}
        />
        <Separator />
        <Card size="sm" className="py-2.5">
          <CardContent className="flex items-baseline justify-between gap-2">
            <span
              className={
                insufficient
                  ? 'text-sm font-medium text-destructive'
                  : 'text-sm font-medium text-muted-foreground'
              }
            >
              {insufficient ? 'Kurang Bayar' : 'Kembalian'}
            </span>
            <span
              className={
                insufficient
                  ? 'type-title type-numeric text-destructive'
                  : 'type-title type-numeric text-emerald-700 dark:text-emerald-400'
              }
            >
              {formatIdr(Math.abs(changeIdr))}
            </span>
          </CardContent>
        </Card>
      </>
    )
  }
  return (
    <Field>
      <FieldLabel htmlFor="pos-payment-ref">Nomor referensi / bukti bayar (opsional)</FieldLabel>
      <Input
        id="pos-payment-ref"
        name="pos-payment-ref"
        autoComplete="off"
        placeholder="Contoh: REF-8291 atau 4 digit terakhir kartu…"
        maxLength={80}
        value={cart.paymentReference}
        onChange={(e) => cart.setPaymentReference(e.target.value)}
      />
    </Field>
  )
}

export function PosPaymentDialog(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  cart: PosCart
  hasOpenShift: boolean
  canShift: boolean
  canTransact: boolean
  pending: boolean
  onOpenShift: () => void
  onConfirm: () => void
}) {
  const { open, onOpenChange, cart, hasOpenShift, canShift, canTransact, pending } = props
  const isCash = cart.paymentMethod === 'cash'
  const cashBlockedByShift = isCash && !hasOpenShift
  const changeIdr = cart.amountPaidIdr - cart.totalIdr
  const insufficient = isCash && cart.amountPaidIdr < cart.totalIdr

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pembayaran</DialogTitle>
          <DialogDescription>
            {cart.totalItemsCount} item · {ORDER_TYPE_LABELS[cart.orderType]}
            {cart.tableLabel.trim() ? ` · Meja ${cart.tableLabel.trim()}` : ''}
            {cart.customerName.trim() ? ` · ${cart.customerName.trim()}` : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-5 pb-5">
          <Card size="sm" className="py-3">
            <CardContent className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">Total Tagihan</span>
              <span className="type-heading type-numeric text-foreground">
                {formatIdr(cart.totalIdr)}
              </span>
            </CardContent>
          </Card>
          <Tabs
            value={cart.paymentMethod}
            onValueChange={(v) => cart.setPaymentMethod(v as PosPaymentMethod)}
          >
            <TabsList aria-label="Metode pembayaran" className="w-full">
              {POS_PAYMENT_METHODS.map((method) => (
                <TabsTrigger key={method} value={method} className="flex-1">
                  {PAYMENT_METHOD_LABELS[method]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <PaymentMethodBody
            cart={cart}
            isCash={isCash}
            cashBlockedByShift={cashBlockedByShift}
            canShift={canShift}
            insufficient={insufficient}
            changeIdr={changeIdr}
            onOpenShift={props.onOpenShift}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Kembali
          </Button>
          <Button
            type="button"
            disabled={!canTransact || cashBlockedByShift || insufficient || pending}
            onClick={props.onConfirm}
          >
            <CheckIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>{pending ? 'Memproses…' : `Selesaikan ${formatIdr(cart.totalIdr)}`}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
