'use client'

import { useEffect } from 'react'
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
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'

const confirmControlSchema = z.object({
  reason: z.string().trim().min(3, 'Tulis alasan perubahan minimal 3 karakter.').max(300),
  currentPassword: z.string().min(1, 'Masukkan kata sandi akunmu untuk melanjutkan.').max(128)
})

export function AdminControlsConfirmDialog({
  open,
  pending,
  summary,
  onOpenChange,
  onConfirm
}: {
  open: boolean
  pending: boolean
  summary: string
  onOpenChange: (open: boolean) => void
  onConfirm: (values: { reason: string; currentPassword: string }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { reason: '', currentPassword: '' },
    validators: { onSubmit: confirmControlSchema },
    onSubmit: async ({ value }) => {
      await onConfirm({
        reason: value.reason.trim(),
        currentPassword: value.currentPassword
      })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (open) {
      form.reset({ reason: '', currentPassword: '' })
    }
  }, [form, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Konfirmasi perubahan sensitif</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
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
          <DialogBody className="flex flex-col gap-4">
            <form.Field name="reason">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="control-confirm-reason">Alasan perubahan</FieldLabel>
                    <Textarea
                      id="control-confirm-reason"
                      name="reason"
                      rows={3}
                      autoComplete="off"
                      placeholder="Contoh: Pembaruan skema database malam hari…"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
            <form.Field name="currentPassword">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="control-confirm-password">Kata sandi akunmu</FieldLabel>
                    <Input
                      id="control-confirm-password"
                      name="currentPassword"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi untuk verifikasi…"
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
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? 'Menyimpan…' : 'Terapkan Perubahan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
