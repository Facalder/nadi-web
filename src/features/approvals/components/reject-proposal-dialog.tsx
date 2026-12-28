'use client'

import { useForm } from '@tanstack/react-form'
import { z } from 'zod'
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import {
  PROPOSAL_DECISION_REASON_LABELS,
  PROPOSAL_DECISION_REASONS,
  type ProposalDecisionReason
} from '@/shared/enums'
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
  onSubmitReason: (reason: ProposalDecisionReason, note?: string) => Promise<void>
}) {
  const rejectFormSchema = proposalDecisionNoteSchema.extend({
    decisionReason: z.enum(PROPOSAL_DECISION_REASONS)
  })
  const form = useForm({
    defaultValues: {
      decisionReason: 'bad_timing' as ProposalDecisionReason,
      decisionNote: ''
    },
    validators: { onSubmit: rejectFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmitReason(value.decisionReason, value.decisionNote.trim() || undefined)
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
            Pilih alasan utama agar asisten menyesuaikan waktu dan saran berikutnya.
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
            <form.Field name="decisionReason">
              {(field) => (
                <Field>
                  <FieldLabel>Alasan penolakan</FieldLabel>
                  <Select
                    value={field.state.value}
                    onValueChange={(next) => {
                      if (next) field.handleChange(next as ProposalDecisionReason)
                    }}
                  >
                    <SelectTrigger aria-label="Alasan penolakan" className="w-full">
                      <SelectValue>
                        {PROPOSAL_DECISION_REASON_LABELS[field.state.value]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {PROPOSAL_DECISION_REASONS.map((reason) => (
                          <SelectItem key={reason} value={reason}>
                            {PROPOSAL_DECISION_REASON_LABELS[reason]}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </form.Field>
            <form.Field name="decisionNote">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="reject-note">Catatan tambahan (opsional)</FieldLabel>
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
          </DialogBody>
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
