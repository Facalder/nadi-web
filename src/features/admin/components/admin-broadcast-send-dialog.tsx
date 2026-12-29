'use client'

import { useEffect } from 'react'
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
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { broadcastPasswordSchema } from '@/shared/broadcast-schemas'
import { formatNumberId } from '@/shared/format'

export function AdminBroadcastSendDialog({
  open,
  pending,
  subject,
  recipientCount,
  onOpenChange,
  onConfirm
}: {
  open: boolean
  pending: boolean
  subject: string
  recipientCount: number
  onOpenChange: (open: boolean) => void
  onConfirm: (currentPassword: string) => void
}) {
  const form = useForm({
    defaultValues: { currentPassword: '' },
    validators: { onSubmit: broadcastPasswordSchema },
    onSubmit: ({ value }) => onConfirm(value.currentPassword)
  })

  useEffect(() => {
    if (open) form.reset({ currentPassword: '' })
  }, [form, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Kirim ke {formatNumberId(recipientCount)} pemilik toko?</DialogTitle>
          <DialogDescription>
            “{subject}” langsung dikirim. Email yang sudah terkirim tidak bisa ditarik kembali.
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
            <form.Field name="currentPassword">
              {(field) => {
                const error = getFirstFieldError(
                  field.state.meta.errors,
                  form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor="broadcast-password">Kata sandi akunmu</FieldLabel>
                    <Input
                      id="broadcast-password"
                      name="currentPassword"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi untuk verifikasi…"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'broadcast-password-error' : undefined}
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value)}
                    />
                    {error && <FieldError id="broadcast-password-error">{error}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Mengirim…' : 'Kirim Email'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
