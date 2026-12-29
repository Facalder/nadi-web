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
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { updateUserAccessSchema } from '@/shared/monitoring-schemas'
import { useUserAccessMutation } from '../hooks/use-admin-people'
import type { AdminUserDto, UpdateUserAccessInput } from '../types'

export type UserAccessTarget = { user: AdminUserDto; action: UpdateUserAccessInput['action'] }

const COPY = {
  block: {
    title: 'Blokir akun ini?',
    submit: 'Blokir Akun',
    reasonHint: 'Pemilik akun menerima alasan ini lewat email.',
    placeholder: 'Contoh: Akun dipakai untuk transaksi palsu…'
  },
  unblock: {
    title: 'Buka blokir akun ini?',
    submit: 'Buka Blokir',
    reasonHint: 'Alasan disimpan di Catatan Aktivitas.',
    placeholder: 'Contoh: Pemilik sudah melakukan verifikasi…'
  }
} as const

function describeTarget({ user, action }: UserAccessTarget): string {
  if (action === 'unblock') return `${user.name} bisa masuk lagi dengan ${user.email}.`
  const stores =
    user.ownedStoresCount > 0
      ? ` ${user.ownedStoresCount} toko miliknya tetap aktif dan karyawannya masih bisa bekerja.`
      : ''
  return `${user.name} langsung keluar dari semua perangkat dan tidak bisa masuk lagi.${stores}`
}

function UserAccessForm({ target, onClose }: { target: UserAccessTarget; onClose: () => void }) {
  const mutation = useUserAccessMutation()
  const copy = COPY[target.action]
  const form = useForm({
    defaultValues: {
      action: target.action,
      reason: '',
      currentPassword: ''
    } as UpdateUserAccessInput,
    validators: { onSubmit: updateUserAccessSchema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField([
        { id: 'user-access-reason', errors: formApi.getFieldMeta('reason')?.errors ?? [] },
        {
          id: 'user-access-password',
          errors: formApi.getFieldMeta('currentPassword')?.errors ?? []
        }
      ]),
    onSubmit: async ({ value }) => {
      await mutation.mutateAsync({ userId: target.user.id, payload: value })
      onClose()
    }
  })

  return (
    <form
      method="POST"
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        form.handleSubmit().catch(() => undefined)
      }}
    >
      <DialogBody className="flex flex-col gap-4">
        <form.Field name="reason">
          {(field) => {
            const error = getFirstFieldError(field.state.meta.errors, true)
            return (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="user-access-reason">Alasan</FieldLabel>
                <Textarea
                  id="user-access-reason"
                  name="reason"
                  rows={3}
                  autoComplete="off"
                  placeholder={copy.placeholder}
                  aria-invalid={Boolean(error)}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                <FieldDescription>{copy.reasonHint}</FieldDescription>
                {error && <FieldError>{error}</FieldError>}
              </Field>
            )
          }}
        </form.Field>
        <form.Field name="currentPassword">
          {(field) => {
            const error = getFirstFieldError(field.state.meta.errors, true)
            return (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="user-access-password">Kata sandi akunmu</FieldLabel>
                <Input
                  id="user-access-password"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi untuk konfirmasi…"
                  aria-invalid={Boolean(error)}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                {error && <FieldError>{error}</FieldError>}
              </Field>
            )
          }}
        </form.Field>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
          Batal
        </Button>
        <Button
          type="submit"
          variant={target.action === 'block' ? 'destructive' : 'default'}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Menyimpan…' : copy.submit}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function UserAccessDialog({
  target,
  onClose
}: {
  target: UserAccessTarget | null
  onClose: () => void
}) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{target ? COPY[target.action].title : 'Akses akun'}</DialogTitle>
          <DialogDescription>{target ? describeTarget(target) : ''}</DialogDescription>
        </DialogHeader>
        {target && (
          <UserAccessForm
            key={`${target.user.id}:${target.action}`}
            target={target}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
