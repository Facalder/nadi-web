'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { InfoIcon } from '@phosphor-icons/react'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { PERMISSION_LABELS } from '@/shared/format'
import { roleFormSchema } from '@/shared/ops-schemas'
import { hasPermission, type Permission } from '@/shared/permissions'
import { PERMISSION_GROUPS } from '@/shared/rbac-labels'
import type { RoleItem, RoleSavePayload } from '../types'

function useRoleForm(onSave: (p: RoleSavePayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: {
      name: '',
      description: '',
      permissions: ['workspace:read'] as Permission[],
      maxPoAmountIdr: -1,
      maxDiscountPercent: -1
    },
    validators: { onBlur: roleFormSchema, onSubmit: roleFormSchema },
    onSubmit: async ({ value }) => {
      await onSave({
        name: value.name.trim(),
        description: value.description.trim() || null,
        permissions: value.permissions,
        maxPoAmountIdr: value.maxPoAmountIdr >= 0 ? value.maxPoAmountIdr : null,
        maxDiscountPercent: value.maxDiscountPercent >= 0 ? value.maxDiscountPercent : null
      })
      onClose()
    }
  })
}

function parseOptionalLimit(raw: string, max?: number): number {
  const trimmed = raw.trim()
  if (trimmed === '') return -1
  const parsed = Math.trunc(Number(trimmed))
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return max !== undefined ? Math.min(max, parsed) : parsed
}

function RoleLimitsFields({ form }: { form: ReturnType<typeof useRoleForm> }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <form.Field name="maxPoAmountIdr">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="role-max-po">Batas nominal PO (Rp)</FieldLabel>
              <Input
                id="role-max-po"
                name="maxPoAmountIdr"
                type="number"
                inputMode="numeric"
                min={0}
                autoComplete="off"
                placeholder="Kosongkan untuk ikut aturan toko…"
                value={field.state.value < 0 ? '' : String(field.state.value)}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(parseOptionalLimit(e.target.value))}
              />
              <FieldDescription>Kosongkan agar otomatis mengikuti batas PO toko.</FieldDescription>
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="maxDiscountPercent">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="role-max-disc">Batas diskon promo (%)</FieldLabel>
              <Input
                id="role-max-disc"
                name="maxDiscountPercent"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                autoComplete="off"
                placeholder="Kosongkan untuk ikut aturan toko…"
                value={field.state.value < 0 ? '' : String(field.state.value)}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(parseOptionalLimit(e.target.value, 100))}
              />
              <FieldDescription>Rentang 0 sampai 100%, atau kosongkan.</FieldDescription>
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
    </div>
  )
}

function RolePermissionsGroups({
  form,
  actorPermissions,
  actorIsOwner
}: {
  form: ReturnType<typeof useRoleForm>
  actorPermissions: readonly Permission[]
  actorIsOwner: boolean
}) {
  return (
    <form.Field name="permissions">
      {(field) => {
        const err = getFirstFieldError(
          field.state.meta.errors,
          field.state.meta.isTouched || form.state.submissionAttempts > 0
        )
        const selected = new Set(field.state.value)
        return (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-label">Daftar izin ({field.state.value.length} dipilih)</span>
              {!actorIsOwner && (
                <span className="text-xs text-muted-foreground">
                  Izin di luar hak akses akunmu dikunci otomatis.
                </span>
              )}
            </div>
            {err && <FieldError>{err}</FieldError>}
            {PERMISSION_GROUPS.map((group) => {
              const selectable = group.permissions.filter(
                (perm) => actorIsOwner || hasPermission(actorPermissions, perm)
              )
              const allSelected =
                selectable.length > 0 && selectable.every((perm) => selected.has(perm))
              return (
                <fieldset key={group.id} className="rounded-xl border border-border bg-card p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {group.label}
                    </legend>
                    {selectable.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          const next = new Set(field.state.value)
                          for (const perm of selectable) {
                            if (allSelected) next.delete(perm)
                            else next.add(perm)
                          }
                          field.handleChange(Array.from(next))
                        }}
                      >
                        {allSelected ? 'Kosongkan' : 'Pilih semua'}
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {group.permissions.map((perm) => (
                      <label
                        key={perm}
                        className="flex min-h-9 cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 text-sm leading-snug hover:bg-accent/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                      >
                        <Checkbox
                          className="mt-0.5"
                          disabled={!actorIsOwner && !hasPermission(actorPermissions, perm)}
                          checked={selected.has(perm)}
                          onCheckedChange={(next) => {
                            const updated = new Set(field.state.value)
                            if (next) updated.add(perm)
                            else updated.delete(perm)
                            field.handleChange(Array.from(updated))
                          }}
                        />
                        <span>{PERMISSION_LABELS[perm]}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )
            })}
          </div>
        )
      }}
    </form.Field>
  )
}

function RoleIdentityFields({ form }: { form: ReturnType<typeof useRoleForm> }) {
  return (
    <>
      <form.Field name="name">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="role-name">Nama jabatan</FieldLabel>
              <Input
                id="role-name"
                name="name"
                autoComplete="off"
                placeholder="Contoh: Kepala Dapur…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="description">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="role-desc">Keterangan singkat</FieldLabel>
            <Input
              id="role-desc"
              name="description"
              autoComplete="off"
              placeholder="Mengatur stok bahan dan pesanan harian…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>
    </>
  )
}

export function RoleFormSheet(props: {
  open: boolean
  onOpenChange: (o: boolean) => void
  editing: RoleItem | null
  pending: boolean
  actorPermissions: readonly Permission[]
  actorIsOwner: boolean
  onSave: (p: RoleSavePayload) => Promise<void>
}) {
  const { open, onOpenChange, editing, pending, actorPermissions, actorIsOwner, onSave } = props
  const form = useRoleForm(onSave, () => onOpenChange(false))
  useEffect(() => {
    if (!open) return
    form.reset({
      name: editing?.name ?? '',
      description: editing?.description ?? '',
      permissions: editing?.permissions ?? ['workspace:read'],
      maxPoAmountIdr: editing?.maxPoAmountIdr ?? -1,
      maxDiscountPercent: editing?.maxDiscountPercent ?? -1
    })
  }, [editing, form, open])
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Ubah jabatan: ${editing.name}` : 'Buat jabatan baru'}
      description="Centang izin dan atur batas nominal PO atau diskon untuk jabatan ini."
      submitLabel="Simpan Jabatan"
      pending={pending}
      size="lg"
      onSubmit={() => void form.handleSubmit()}
    >
      {editing && editing.memberCount > 0 && (
        <Alert variant="info" role="status">
          <InfoIcon aria-hidden="true" />
          <AlertTitle>Berlaku langsung untuk {editing.memberCount} karyawan aktif</AlertTitle>
          <AlertDescription>
            Perubahan izin dan batas nominal akan langsung aktif pada seluruh staf jabatan ini.
          </AlertDescription>
        </Alert>
      )}
      <RoleIdentityFields form={form} />
      <RoleLimitsFields form={form} />
      <RolePermissionsGroups
        form={form}
        actorPermissions={actorPermissions}
        actorIsOwner={actorIsOwner}
      />
    </FormSheetFrame>
  )
}
