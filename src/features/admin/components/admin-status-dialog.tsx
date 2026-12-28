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
import { Textarea } from '@/components/ui/textarea'
import { getFirstFieldError } from '@/lib/form-helpers'
import type { WorkspaceStatus } from '@/shared/enums'
import { adminWorkspaceStatusFormSchema } from '@/shared/ops-schemas'
import type { AdminWorkspaceItem } from '../types'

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
  }) => Promise<void>
}) {
  const isSuspending = target?.nextStatus === 'suspended'
  const form = useForm({
    defaultValues: {
      status: (target?.nextStatus ?? 'suspended') as WorkspaceStatus,
      suspendedReason: ''
    },
    validators: { onSubmit: adminWorkspaceStatusFormSchema },
    onSubmit: async ({ value }) => {
      if (!target) return
      await onSubmit({
        workspaceId: target.workspace.id,
        status: target.nextStatus,
        suspendedReason:
          target.nextStatus === 'suspended' ? value.suspendedReason.trim() || null : null
      })
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (target) {
      form.reset({
        status: target.nextStatus,
        suspendedReason: target.workspace.suspendedReason ?? ''
      })
    }
  }, [form, target])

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
            <DialogBody>
              <form.Field name="suspendedReason">
                {(field) => {
                  const err = getFirstFieldError(
                    field.state.meta.errors,
                    field.state.meta.isTouched || form.state.submissionAttempts > 0
                  )
                  return (
                    <Field data-invalid={Boolean(err)}>
                      <FieldLabel htmlFor="admin-suspend-reason">Alasan penonaktifan</FieldLabel>
                      <Textarea
                        id="admin-suspend-reason"
                        name="suspendedReason"
                        rows={3}
                        autoComplete="off"
                        placeholder="Contoh: Aktivitas pembatalan transaksi tidak wajar…"
                        value={field.state.value}
                        onChange={(e) => field.handleChange(e.target.value)}
                      />
                      {err && <FieldError>{err}</FieldError>}
                    </Field>
                  )
                }}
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
