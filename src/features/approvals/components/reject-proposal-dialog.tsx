'use client'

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
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { proposalDecisionNoteSchema } from '@/shared/ops-schemas'

export function RejectProposalDialog({
  open,
  pending,
  onOpenChange,
  onSubmitReason
}: {
  open: boolean
  pending: boolean
  onOpenChange: (open: boolean) => void
  onSubmitReason: (note?: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { decisionNote: '' },
    validators: { onSubmit: proposalDecisionNoteSchema },
    onSubmit: async ({ value }) => {
      await onSubmitReason(value.decisionNote.trim() || undefined)
      form.reset()
      onOpenChange(false)
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tolak saran ini</DialogTitle>
          <DialogDescription>
            Saran tidak akan dijalankan. Kamu boleh menambahkan alasan singkat sebagai catatan.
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
        >
          <div className="flex flex-col gap-4 px-5 pb-5">
            <form.Field name="decisionNote">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="reject-note">Alasan (opsional)</FieldLabel>
                    <Textarea
                      id="reject-note"
                      name="decisionNote"
                      autoComplete="off"
                      placeholder="Contoh: stok gudang masih cukup minggu ini…"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.target.value)}
                      aria-invalid={Boolean(err)}
                      aria-describedby={err ? 'reject-note-error' : undefined}
                    />
                    {err && <FieldError id="reject-note-error">{err}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? 'Memproses…' : 'Tolak Saran'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
