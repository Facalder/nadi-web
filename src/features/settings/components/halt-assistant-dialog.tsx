'use client'

import { useForm } from '@tanstack/react-form'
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
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import { killSwitchReasonFormSchema } from '@/shared/ops-schemas'

export function HaltAssistantDialog({
  open,
  pending,
  onOpenChange,
  onHalt
}: {
  open: boolean
  pending: boolean
  onOpenChange: (open: boolean) => void
  onHalt: (reason: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { reason: '' },
    validators: { onSubmit: killSwitchReasonFormSchema },
    onSubmit: async ({ value }) => {
      await onHalt(value.reason.trim())
      form.reset()
      onOpenChange(false)
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hentikan asisten sementara?</DialogTitle>
          <DialogDescription>
            Semua saran otomatis dihentikan. Kasir tetap berjalan normal.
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
                    <FieldLabel htmlFor="halt-reason">Alasan penghentian</FieldLabel>
                    <Textarea
                      id="halt-reason"
                      name="reason"
                      autoComplete="off"
                      placeholder="Contoh: ingin cek harga manual dulu…"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                    {err && <FieldError>{err}</FieldError>}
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
              {pending ? 'Menghentikan…' : 'Ya, Hentikan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
