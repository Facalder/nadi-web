'use client'

import { Label } from '@/components/ui/label'
import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { InfoIcon } from '@phosphor-icons/react'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldError, FieldSet, FieldLegend } from '@/components/ui/field'
import { getFirstFieldError } from '@/lib/form-helpers'
import { PERMISSION_LABELS } from '@/shared/format'
import { roleFormSchema } from '@/shared/ops-schemas'
import { hasPermission, type Permission } from '@/shared/permissions'
import { PERMISSION_GROUPS } from '@/shared/rbac-labels'
import type { RoleItem, RoleSavePayload } from '../types'
import { RoleIdentityFields, RoleLimitsFields } from './role-form-fields'

export type RoleFormApi = ReturnType<typeof useRoleForm>

function useRoleForm(onSave: (p: RoleSavePayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      permissions: ['workspace:read'] as Permission[],
      maxPoAmountIdr: -1,
      maxDiscountPercent: -1
    },
    validators: { onChange: roleFormSchema, onSubmit: roleFormSchema },
    onSubmit: async ({ value }) => {
      const normalizedSlug = value.slug.trim()
      await onSave({
        name: value.name.trim(),
        ...(normalizedSlug ? { slug: normalizedSlug } : {}),
        description: value.description.trim() || null,
        permissions: value.permissions,
        maxPoAmountIdr: value.maxPoAmountIdr >= 0 ? value.maxPoAmountIdr : null,
        maxDiscountPercent: value.maxDiscountPercent >= 0 ? value.maxDiscountPercent : null
      })
      onClose()
    }
  })
}

function RolePermissionsGroups({
  form,
  actorPermissions,
  actorIsOwner
}: {
  form: RoleFormApi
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
                <Card key={group.id} className="block gap-0 p-3">
                  <FieldSet className="gap-0">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <FieldLegend
                        variant="label"
                        className="text-xs font-semibold text-muted-foreground"
                      >
                        {group.label}
                      </FieldLegend>
                      {selectable.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            const next = new Set(field.state.value)
                            for (const perm of selectable) {
                              if (allSelected) next.delete(perm)
                              else next.add(perm)
                            }
                            field.handleChange(Array.from(next))
                            field.handleBlur()
                          }}
                        >
                          {allSelected ? 'Kosongkan' : 'Pilih semua'}
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {group.permissions.map((perm) => (
                        <Label
                          key={perm}
                          className="flex min-h-9 cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 text-sm leading-snug font-normal hover:bg-accent/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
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
                              field.handleBlur()
                            }}
                          />
                          <span>{PERMISSION_LABELS[perm]}</span>
                        </Label>
                      ))}
                    </div>
                  </FieldSet>
                </Card>
              )
            })}
          </div>
        )
      }}
    </form.Field>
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
      slug: editing?.slug ?? '',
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
      description="Centang izin dan atur batas belanja stok atau diskon untuk jabatan ini."
      submitLabel="Simpan Jabatan"
      pending={pending}
      size="lg"
      form={form}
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
      <RoleIdentityFields form={form} isSystem={Boolean(editing?.isSystem)} />
      <RoleLimitsFields form={form} />
      <RolePermissionsGroups
        form={form}
        actorPermissions={actorPermissions}
        actorIsOwner={actorIsOwner}
      />
    </FormSheetFrame>
  )
}
