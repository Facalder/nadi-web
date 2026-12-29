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
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import type { WorkspaceStatus } from '@/shared/enums'
import { adminWorkspaceStatusFormSchema } from '@/shared/platform-schemas'
import type { AdminWorkspaceItem } from '../types'

function SuspendReasonField({
  value,
  error,
  onChange
}: {
  value: string
  error?: string
  onChange: (next: string) => void
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="admin-suspend-reason">Alasan penonaktifan</FieldLabel>
      <Textarea
        id="admin-suspend-reason"
        name="suspendedReason"
        rows={3}
        autoComplete="off"
        placeholder="Contoh: Aktivitas pembatalan transaksi tidak wajar…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

function SuspendPasswordField({
  value,
  error,
  onChange
}: {
  value: string
  error?: string
  onChange: (next: string) => void
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="admin-suspend-password">Kata sandi akunmu</FieldLabel>
      <Input
        id="admin-suspend-password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        placeholder="Masukkan kata sandi untuk konfirmasi…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

export function AdminStatusDialog({
  target,
  pending,
  onOpenChange,
  onSubmit
}: {
  target: { workspace: AdminWorkspaceItem; nextStatus: WorkspaceStatus } | null
  pending: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: {
    workspaceId: string
    status: WorkspaceStatus
    suspendedReason: string | null
    currentPassword?: string
  }) => Promise<void>
}) {
  const isSuspending = target?.nextStatus === 'suspended'
  const form = useForm({
    defaultValues: {
      status: (target?.nextStatus ?? 'suspended') as WorkspaceStatus,
      suspendedReason: '',
      currentPassword: ''
    },
    validators: { onSubmit: adminWorkspaceStatusFormSchema },
    onSubmit: async ({ value }) => {
      if (!target) return
      await onSubmit({
        workspaceId: target.workspace.id,
        status: target.nextStatus,
        suspendedReason:
          target.nextStatus === 'suspended' ? value.suspendedReason.trim() || null : null,
        ...(target.nextStatus === 'suspended' ? { currentPassword: value.currentPassword } : {})
      })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (!target) return
    form.reset({
      status: target.nextStatus,
      suspendedReason: target.workspace.suspendedReason ?? '',
      currentPassword: ''
    })
  }, [form, target])

  const showErr = (meta: { isTouched: boolean; errors: readonly unknown[] }) =>
    getFirstFieldError(meta.errors, meta.isTouched || form.state.submissionAttempts > 0)

  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isSuspending ? 'Nonaktifkan toko ini?' : 'Aktifkan kembali toko ini?'}
          </DialogTitle>
          <DialogDescription>
            {target
              ? isSuspending
                ? `${target.workspace.name} akan ditandai nonaktif dan akses operasionalnya dibatasi.`
                : `${target.workspace.name} akan kembali beroperasi secara normal.`
              : ''}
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
          {isSuspending && (
            <DialogBody className="flex flex-col gap-4">
              <form.Field name="suspendedReason">
                {(field) => (
                  <SuspendReasonField
                    value={field.state.value}
                    error={showErr(field.state.meta)}
                    onChange={(next) => field.handleChange(next)}
                  />
                )}
              </form.Field>
              <form.Field name="currentPassword">
                {(field) => (
                  <SuspendPasswordField
                    value={field.state.value}
                    error={showErr(field.state.meta)}
                    onChange={(next) => field.handleChange(next)}
                  />
                )}
              </form.Field>
            </DialogBody>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant={isSuspending ? 'destructive' : 'default'}
              disabled={pending}
            >
              {pending ? 'Menyimpan…' : isSuspending ? 'Nonaktifkan Toko' : 'Aktifkan Toko'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
