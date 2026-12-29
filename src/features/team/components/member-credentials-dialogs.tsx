'use client'

import { Card } from '@/components/ui/card'
import { useForm } from '@tanstack/react-form'
import { CopyIcon } from '@phosphor-icons/react'
import { toast } from '@/lib/toast'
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
import { APP_CONSTANTS } from '@/shared/constants'
import { resetMemberPasswordFormSchema } from '@/shared/ops-schemas'

export type ProvisionedCredentials = {
  name: string
  email: string
  temporaryPassword: string
}

export function CredentialSummaryDialog({
  credentials,
  onClose
}: {
  credentials: ProvisionedCredentials | null
  onClose: () => void
}) {
  async function handleCopy() {
    if (!credentials) return
    const text = `ID Masuk: ${credentials.email}\nKata Sandi Sementara: ${credentials.temporaryPassword}`
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Detail masuk berhasil disalin.')
    } catch {
      toast.error('Gagal menyalin otomatis. Salin manual dari layar.')
    }
  }
  return (
    <Dialog open={Boolean(credentials)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Akun karyawan siap dipakai</DialogTitle>
          <DialogDescription>
            Berikan detail masuk ini ke {credentials?.name ?? 'karyawan'}. Kata sandi sementara
            hanya ditampilkan sekali dan wajib diganti saat login pertama.
          </DialogDescription>
        </DialogHeader>
        {credentials && (
          <DialogBody>
            <Card className="flex flex-col gap-3 p-4 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">ID Masuk / Email</span>
                <span className="type-mono font-medium break-all text-foreground">
                  {credentials.email}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Kata Sandi Sementara</span>
                <span className="type-mono font-medium break-all text-foreground">
                  {credentials.temporaryPassword}
                </span>
              </div>
            </Card>
          </DialogBody>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => void handleCopy()}>
            <CopyIcon aria-hidden="true" />
            <span>Salin Detail</span>
          </Button>
          <Button type="button" onClick={onClose}>
            Selesai
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ResetMemberPasswordDialog({
  open,
  memberName,
  pending,
  onOpenChange,
  onReset
}: {
  open: boolean
  memberName: string
  pending: boolean
  onOpenChange: (o: boolean) => void
  onReset: (password: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { temporaryPassword: '' },
    validators: {
      onChange: resetMemberPasswordFormSchema,
      onSubmit: resetMemberPasswordFormSchema
    },
    onSubmit: async ({ value }) => {
      await onReset(value.temporaryPassword)
      form.reset()
      onOpenChange(false)
    }
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ganti kata sandi sementara</DialogTitle>
          <DialogDescription>
            Kata sandi baru untuk {memberName}. Semua sesi aktif akun ini akan otomatis keluar.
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
            <form.Field name="temporaryPassword">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isBlurred || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="reset-mem-pass">Kata sandi baru</FieldLabel>
                    <Input
                      id="reset-mem-pass"
                      name="temporaryPassword"
                      type="password"
                      autoComplete="new-password"
                      placeholder={`Minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter…`}
                      value={field.state.value}
                      onBlur={field.handleBlur}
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
            <Button type="submit" disabled={pending}>
              {pending ? 'Menyimpan…' : 'Simpan Sandi'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
