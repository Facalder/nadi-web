'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { closeShiftFormSchema } from '@/shared/ops-schemas'

type CloseShiftTarget = {
  id: string
  openedAt: string
  openingCashIdr: number
  expectedCashIdr?: number | null
}

function ShiftMetaStrip({
  openedAt,
  openingCashIdr,
  expectedCashIdr
}: {
  openedAt: string
  openingCashIdr: number
  expectedCashIdr: number
}) {
  return (
    <Card className="block gap-0 divide-y divide-border p-0 text-sm">
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <span className="text-muted-foreground">Dibuka</span>
        <span className="type-numeric font-medium text-foreground">
          {formatDateTimeId(openedAt)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <span className="text-muted-foreground">Modal awal</span>
        <span className="type-numeric font-medium text-foreground">
          {formatIdr(openingCashIdr)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 bg-muted/50 px-3.5 py-2.5">
        <span className="font-medium text-foreground">Perkiraan kas di laci</span>
        <span className="type-numeric font-semibold text-foreground">
          {formatIdr(expectedCashIdr)}
        </span>
      </div>
    </Card>
  )
}

function ShiftVarianceHint({
  actualCashIdr,
  expectedCashIdr
}: {
  actualCashIdr: number
  expectedCashIdr: number
}) {
  const diff = actualCashIdr - expectedCashIdr
  const tone = diff < 0 ? 'text-destructive' : diff > 0 ? 'text-success' : undefined
  return (
    <FieldDescription className={tone}>
      {diff === 0
        ? 'Sesuai perkiraan sistem (selisih Rp0).'
        : `Selisih ${diff > 0 ? '+' : '-'}${formatIdr(Math.abs(diff))} dari perkiraan sistem.`}
    </FieldDescription>
  )
}

type CloseShiftDialogProps = {
  open?: boolean
  shift: CloseShiftTarget | null
  pending: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: {
    shiftId: string
    actualCashIdr: number
    notes: string | null
  }) => Promise<void>
}

export function CloseShiftDialog({
  open,
  shift,
  pending,
  onOpenChange,
  onSubmit
}: CloseShiftDialogProps) {
  const isOpen = open ?? Boolean(shift)
  const expectedCashIdr = shift?.expectedCashIdr ?? shift?.openingCashIdr ?? 0
  const form = useForm({
    defaultValues: { actualCashIdr: 0, notes: '' },
    validators: { onSubmit: closeShiftFormSchema },
    onSubmit: async ({ value }) => {
      if (!shift) return
      await onSubmit({
        shiftId: shift.id,
        actualCashIdr: value.actualCashIdr,
        notes: value.notes.trim() || null
      })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (isOpen && shift) {
      form.reset({ actualCashIdr: shift.expectedCashIdr ?? shift.openingCashIdr, notes: '' })
    }
  }, [form, isOpen, shift])

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tutup shift kasir</DialogTitle>
          <DialogDescription>
            Nominal otomatis diisi dari modal awal, penjualan tunai, dan kas laci. Ubah jika uang
            fisik berbeda.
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
            {shift && (
              <ShiftMetaStrip
                openedAt={shift.openedAt}
                openingCashIdr={shift.openingCashIdr}
                expectedCashIdr={expectedCashIdr}
              />
            )}
            <form.Field name="actualCashIdr">
              {(field) => (
                <div className="flex flex-col gap-1.5">
                  <RupiahField
                    id="shift-actual-cash"
                    name="actualCashIdr"
                    label="Uang tunai hasil hitungan"
                    placeholder="Masukkan total tunai di laci…"
                    error={getFirstFieldError(
                      field.state.meta.errors,
                      field.state.meta.isTouched || form.state.submissionAttempts > 0
                    )}
                    value={field.state.value}
                    onValueChange={(next) => field.handleChange(next ?? 0)}
                  />
                  <ShiftVarianceHint
                    actualCashIdr={field.state.value}
                    expectedCashIdr={expectedCashIdr}
                  />
                </div>
              )}
            </form.Field>
            <form.Field name="notes">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="shift-close-notes">
                    Catatan tutup shift (opsional)
                  </FieldLabel>
                  <Textarea
                    id="shift-close-notes"
                    name="notes"
                    rows={2}
                    autoComplete="off"
                    placeholder="Contoh: Semua uang disetor ke brankas…"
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
              {pending ? 'Menutup…' : 'Tutup Shift'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
