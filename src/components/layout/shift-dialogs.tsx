'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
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
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { closeShiftFormSchema, openShiftFormSchema } from '@/shared/ops-schemas'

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
        >
          <div className="flex flex-col gap-4 px-5 pb-5">
            <form.Field name="openingCashIdr">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="shift-opening-cash">Modal awal di laci (Rp)</FieldLabel>
                    <Input
                      id="shift-opening-cash"
                      name="openingCashIdr"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="Contoh: 200000…"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(Number(e.target.value || 0))}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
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
          </div>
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

function ShiftMetaStrip({
  openedAt,
  openingCashIdr
}: {
  openedAt: string
  openingCashIdr: number
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm">
      <span className="text-muted-foreground">Dibuka {formatDateTimeId(openedAt)}</span>
      <span className="type-numeric font-medium text-foreground">
        Modal: {formatIdr(openingCashIdr)}
      </span>
    </div>
  )
}

export function CloseShiftDialog({
  shift,
  pending,
  onOpenChange,
  onSubmit
}: {
  shift: { id: string; openedAt: string; openingCashIdr: number } | null
  pending: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: {
    shiftId: string
    actualCashIdr: number
    notes: string | null
  }) => Promise<void>
}) {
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
    if (shift) form.reset({ actualCashIdr: shift.openingCashIdr, notes: '' })
  }, [form, shift])

  return (
    <Dialog open={Boolean(shift)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tutup shift kasir</DialogTitle>
          <DialogDescription>
            Hitung seluruh uang tunai di laci lalu masukkan nominal sebenarnya untuk mencocokkan
            selisih kas.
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
            {shift && (
              <ShiftMetaStrip openedAt={shift.openedAt} openingCashIdr={shift.openingCashIdr} />
            )}
            <form.Field name="actualCashIdr">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="shift-actual-cash">
                      Uang tunai hasil hitungan (Rp)
                    </FieldLabel>
                    <Input
                      id="shift-actual-cash"
                      name="actualCashIdr"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="Masukkan total tunai di laci…"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(Number(e.target.value || 0))}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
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
          </div>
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
