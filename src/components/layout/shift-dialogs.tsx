'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { RupiahField } from '@/components/layout/rupiah-input'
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
import { Field, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { openShiftFormSchema } from '@/shared/ops-schemas'

export { CloseShiftDialog } from './close-shift-dialog'

export function OpenShiftDialog({
  open,
  pending,
  onOpenChange,
  onSubmit
}: {
  open: boolean
  pending: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: { openingCashIdr: number; notes: string | null }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { openingCashIdr: 0, notes: '' },
    validators: { onSubmit: openShiftFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit({
        openingCashIdr: value.openingCashIdr,
        notes: value.notes.trim() || null
      })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (open) form.reset({ openingCashIdr: 0, notes: '' })
  }, [form, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buka shift kasir</DialogTitle>
          <DialogDescription>
            Catat uang modal awal di laci kasir sebelum mulai menerima transaksi hari ini.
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
            <form.Field name="openingCashIdr">
              {(field) => (
                <RupiahField
                  id="shift-opening-cash"
                  name="openingCashIdr"
                  label="Modal awal di laci"
                  placeholder="Contoh: 200.000…"
                  error={getFirstFieldError(
                    field.state.meta.errors,
                    field.state.meta.isTouched || form.state.submissionAttempts > 0
                  )}
                  value={field.state.value}
                  onValueChange={(next) => field.handleChange(next ?? 0)}
                />
              )}
            </form.Field>
            <form.Field name="notes">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="shift-open-notes">Catatan shift (opsional)</FieldLabel>
                  <Textarea
                    id="shift-open-notes"
                    name="notes"
                    rows={2}
                    autoComplete="off"
                    placeholder="Contoh: Shift pagi kasir depan…"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </Field>
              )}
            </form.Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Membuka…' : 'Buka Shift'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
