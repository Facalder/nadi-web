'use client'

import { useForm } from '@tanstack/react-form'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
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
import { formatDateTimeId, formatIdr, PAYMENT_METHOD_LABELS } from '@/shared/format'
import { voidTransactionFormSchema } from '@/shared/ops-schemas'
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
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Struk {detail?.receiptNo ?? ''}</SheetTitle>
          <SheetDescription>{detail ? formatDateTimeId(detail.transactedAt) : ''}</SheetDescription>
        </SheetHeader>
        {detail && (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
              {detail.items.map((line) => (
                <li key={line.id} className="flex items-center justify-between gap-3 p-3.5 text-sm">
                  <div>
                    <p className="font-medium text-foreground">{line.productNameSnapshot}</p>
                    <p className="type-numeric text-xs text-muted-foreground">
                      {line.qty} × {formatIdr(line.unitPriceIdr)}
                    </p>
                  </div>
                  <span className="type-numeric font-medium">{formatIdr(line.lineTotalIdr)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Diskon</dt>
                <dd className="type-numeric">{formatIdr(detail.discountIdr)}</dd>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd className="type-numeric">{formatIdr(detail.totalIdr)}</dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>Bayar ({PAYMENT_METHOD_LABELS[detail.paymentMethod]})</dt>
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
  onConfirm: (reason: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { reason: '' },
    validators: { onSubmit: voidTransactionFormSchema },
    onSubmit: async ({ value }) => {
      await onConfirm(value.reason.trim())
      form.reset()
      onOpenChange(false)
    }
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Batalkan transaksi?</DialogTitle>
          <DialogDescription>
            Stok barang dikembalikan otomatis. Tulis alasan pembatalan.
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
        >
          <div className="flex flex-col gap-4 px-5 pb-5">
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
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? 'Membatalkan…' : 'Ya, Batalkan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
