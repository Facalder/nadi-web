'use client'

import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { RefundOutsideDrawerField } from '@/components/layout/refund-drawer-field'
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
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { isRefundConfirmationError } from '@/shared/api-error'
import { voidTransactionFormSchema } from '@/shared/ops-schemas'
import { formatQueueNumber } from '@/shared/phone'
import type { PosTransactionResult } from '../types'

export function PosVoidDialog({
  target,
  pending,
  onClose,
  onConfirm
}: {
  target: PosTransactionResult | null
  pending: boolean
  onClose: () => void
  onConfirm: (txId: string, reason: string, refundOutsideDrawer: boolean) => Promise<void>
}) {
  const [needsRefundChoice, setNeedsRefundChoice] = useState(false)
  const [outsideDrawer, setOutsideDrawer] = useState(false)
  const form = useForm({
    defaultValues: { reason: '' },
    validators: { onChange: voidTransactionFormSchema, onSubmit: voidTransactionFormSchema },
    onSubmit: async ({ value }) => {
      if (!target) return
      try {
        await onConfirm(target.id, value.reason.trim(), outsideDrawer)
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
    onClose()
  }

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Batalkan {target ? formatQueueNumber(target.queueNumber, target.receiptNo) : ''}?
          </DialogTitle>
          <DialogDescription>
            Stok akan dikembalikan otomatis dan layar dapur akan menerima tanda dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <form
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody>
            <form.Field name="reason">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isBlurred || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="pos-void-reason">Alasan pembatalan</FieldLabel>
                    <Input
                      id="pos-void-reason"
                      name="reason"
                      autoComplete="off"
                      placeholder="Contoh: Pembeli salah pesan menu…"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
            {needsRefundChoice ? (
              <RefundOutsideDrawerField
                id="pos-void-outside-drawer"
                checked={outsideDrawer}
                onCheckedChange={setOutsideDrawer}
              />
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={close}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={pending || (needsRefundChoice && !outsideDrawer)}
            >
              {pending ? 'Membatalkan…' : 'Batalkan Transaksi'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
