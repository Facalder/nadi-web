'use client'

import { Item } from '@/components/ui/item'
import { useForm } from '@tanstack/react-form'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { OrderLineDetails } from '@/components/layout/order-line-details'
import { RefundOutsideDrawerField } from '@/components/layout/refund-drawer-field'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { isRefundConfirmationError } from '@/shared/api-error'
import {
  formatDateTimeId,
  formatIdr,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS
} from '@/shared/format'
import { voidTransactionFormSchema } from '@/shared/ops-schemas'
import { formatQueueNumber } from '@/shared/phone'
import type { TransactionItem } from '../types'

export function TransactionDetailSheet({
  detail,
  canVoid,
  onClose,
  onRequestVoid
}: {
  detail: TransactionItem | null
  canVoid: boolean
  onClose: () => void
  onRequestVoid: (tx: TransactionItem) => void
}) {
  return (
    <Sheet
      open={Boolean(detail)}
      onOpenChange={(n) => {
        if (!n) onClose()
      }}
    >
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>
            {detail ? `${formatQueueNumber(detail.queueNumber, detail.receiptNo)} · ` : ''}
            Struk {detail?.receiptNo ?? ''}
          </SheetTitle>
          <SheetDescription>
            {detail &&
              `${formatDateTimeId(detail.transactedAt)} · ${ORDER_TYPE_LABELS[detail.orderType]}${detail.tableLabel ? ` · Meja ${detail.tableLabel}` : ''}${detail.customerName ? ` · ${detail.customerName}` : ''}`}
          </SheetDescription>
        </SheetHeader>
        {detail && (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
            <Item
              variant="outline"
              render={<ul />}
              className="flex-col flex-nowrap items-stretch gap-0 divide-y divide-border p-0"
            >
              {detail.items.map((line) => (
                <li key={line.id} className="flex items-center justify-between gap-3 p-3.5 text-sm">
                  <div>
                    <p className="font-medium text-foreground">{line.productNameSnapshot}</p>
                    <OrderLineDetails options={line.options} note={line.note} />
                    <p className="type-numeric text-xs text-muted-foreground">
                      {line.qty} × {formatIdr(line.unitPriceIdr)}
                    </p>
                  </div>
                  <span className="type-numeric font-medium">{formatIdr(line.lineTotalIdr)}</span>
                </li>
              ))}
            </Item>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Diskon</dt>
                <dd className="type-numeric">{formatIdr(detail.discountIdr)}</dd>
              </div>
              {detail.serviceIdr > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Biaya layanan</dt>
                  <dd className="type-numeric">{formatIdr(detail.serviceIdr)}</dd>
                </div>
              )}
              {detail.taxIdr > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Pajak</dt>
                  <dd className="type-numeric">{formatIdr(detail.taxIdr)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd className="type-numeric">{formatIdr(detail.totalIdr)}</dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>
                  Bayar ({PAYMENT_METHOD_LABELS[detail.paymentMethod]}
                  {detail.paymentReference ? ` · ${detail.paymentReference}` : ''})
                </dt>
                <dd className="type-numeric">{formatIdr(detail.amountPaidIdr)}</dd>
              </div>
            </dl>
            {detail.voidReason && (
              <Alert variant="destructive" role="status">
                <WarningCircleIcon aria-hidden="true" />
                <AlertTitle>Alasan pembatalan</AlertTitle>
                <AlertDescription>{detail.voidReason}</AlertDescription>
              </Alert>
            )}
            {canVoid && detail.status === 'completed' && (
              <Button
                type="button"
                variant="destructive"
                onClick={() => onRequestVoid(detail)}
                className="mt-auto"
              >
                Batalkan Transaksi ini
              </Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

export function VoidTransactionDialog({
  open,
  pending,
  onOpenChange,
  onConfirm
}: {
  open: boolean
  pending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (reason: string, refundOutsideDrawer: boolean) => Promise<void>
}) {
  const [needsRefundChoice, setNeedsRefundChoice] = useState(false)
  const [outsideDrawer, setOutsideDrawer] = useState(false)
  const form = useForm({
    defaultValues: { reason: '' },
    validators: { onSubmit: voidTransactionFormSchema },
    onSubmit: async ({ value }) => {
      try {
        await onConfirm(value.reason.trim(), outsideDrawer)
      } catch (error) {
        if (!isRefundConfirmationError(error)) throw error
        setNeedsRefundChoice(true)
        return
      }
      close()
    }
  })
  const close = () => {
    form.reset()
    setNeedsRefundChoice(false)
    setOutsideDrawer(false)
    onOpenChange(false)
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Batalkan transaksi?</DialogTitle>
          <DialogDescription>
            Stok menu dan bahan dikembalikan otomatis. Tulis alasan pembatalan.
          </DialogDescription>
        </DialogHeader>
        <form
          method="POST"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void form.handleSubmit()
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody>
            <form.Field name="reason">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="void-reason">Alasan pembatalan</FieldLabel>
                    <Textarea
                      id="void-reason"
                      name="reason"
                      autoComplete="off"
                      placeholder="Contoh: pelanggan membatalkan pesanan…"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
            {needsRefundChoice ? (
              <RefundOutsideDrawerField
                id="void-outside-drawer"
                checked={outsideDrawer}
                onCheckedChange={setOutsideDrawer}
              />
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              Tutup
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={pending || (needsRefundChoice && !outsideDrawer)}
            >
              {pending ? 'Membatalkan…' : 'Ya, Batalkan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
