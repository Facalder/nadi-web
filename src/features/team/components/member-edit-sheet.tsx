'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getFirstFieldError } from '@/lib/form-helpers'
import { PERMISSION_LABELS } from '@/shared/format'
import { updateMemberFormSchema } from '@/shared/ops-schemas'
import {
  hasPermission,
  resolveEffectivePermissions,
  type MemberPermissionOverrides,
  type Permission
} from '@/shared/permissions'
import { PERMISSION_GROUPS } from '@/shared/rbac-labels'
import type { MemberItem, RoleItem, UpdateMemberPayload } from '../types'

function toggleOverridePermission(
  perm: Permission,
  inBaseRole: boolean,
  current: MemberPermissionOverrides,
  nextChecked: boolean
): MemberPermissionOverrides {
  const grant = new Set(current.grant)
  const revoke = new Set(current.revoke)
  if (inBaseRole) {
    grant.delete(perm)
    if (nextChecked) revoke.delete(perm)
    else revoke.add(perm)
  } else {
    revoke.delete(perm)
    if (nextChecked) grant.add(perm)
    else grant.delete(perm)
  }
  return { grant: Array.from(grant), revoke: Array.from(revoke) }
}

function useEditMemberForm(
  member: MemberItem | null,
  onSave: (memberId: string, payload: UpdateMemberPayload) => Promise<void>,
  onClose: () => void
) {
  return useForm({
    defaultValues: {
      roleId: member?.roleId ?? '',
      employeeCode: member?.employeeCode ?? '',
      jobTitle: member?.jobTitle ?? '',
      isActive: member?.isActive ?? true,
      extraPermissions: member?.extraPermissions ?? { grant: [], revoke: [] }
    },
    validators: { onBlur: updateMemberFormSchema, onSubmit: updateMemberFormSchema },
    onSubmit: async ({ value }) => {
      if (!member) return
      await onSave(member.id, {
        roleId: value.roleId,
        employeeCode: value.employeeCode.trim() || null,
        jobTitle: value.jobTitle.trim() || null,
        isActive: value.isActive,
        extraPermissions: value.extraPermissions
      })
      onClose()
    }
  })
}

function MemberOverrideMatrix(props: {
  role: RoleItem | undefined
  overrides: MemberPermissionOverrides
  actorPermissions: readonly Permission[]
  actorIsOwner: boolean
  onChange: (next: MemberPermissionOverrides) => void
}) {
  const { role, overrides, actorPermissions, actorIsOwner, onChange } = props
  if (!role || role.systemKey === 'owner') {
    return (
      <div className="rounded-xl border border-border bg-card p-3.5 text-sm text-muted-foreground">
        Jabatan Pemilik selalu memiliki akses penuh dan tidak memerlukan penyesuaian izin khusus.
      </div>
    )
  }
  const baseSet = new Set(role.permissions)
  const effective = new Set(
    resolveEffectivePermissions({
      systemKey: role.systemKey,
      rolePermissions: role.permissions,
      overrides
    })
  )
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-label">Izin khusus karyawan ({effective.size} izin aktif)</span>
        <span className="text-xs text-muted-foreground">
          +{overrides.grant.length} tambahan · -{overrides.revoke.length} dicabut
        </span>
      </div>
      {PERMISSION_GROUPS.map((group) => (
        <fieldset key={group.id} className="rounded-xl border border-border bg-card p-3">
          <legend className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {group.label}
          </legend>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {group.permissions.map((perm) => {
              const allowed = actorIsOwner || hasPermission(actorPermissions, perm)
              return (
                <label
                  key={perm}
                  className="flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 text-sm hover:bg-accent/50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                >
                  <span className="flex items-center gap-2">
                    <Checkbox
                      disabled={!allowed}
                      checked={effective.has(perm)}
                      onCheckedChange={(next) =>
                        onChange(
                          toggleOverridePermission(
                            perm,
                            baseSet.has(perm),
                            overrides,
                            Boolean(next)
                          )
                        )
                      }
                    />
                    <span>{PERMISSION_LABELS[perm]}</span>
                  </span>
                  {overrides.grant.includes(perm) && <Badge variant="default">+Khusus</Badge>}
                  {overrides.revoke.includes(perm) && <Badge variant="destructive">Dicabut</Badge>}
                </label>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

function EditMemberFields({
  form,
  roles,
  isSelf
}: {
  form: ReturnType<typeof useEditMemberForm>
  roles: readonly RoleItem[]
  isSelf: boolean
}) {
  return (
    <>
      <form.Field name="roleId">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isTouched || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel>Jabatan</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(v) => {
                  if (!v) return
                  field.handleChange(v)
                  form.setFieldValue('extraPermissions', { grant: [], revoke: [] })
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih jabatan…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>
                Mengganti jabatan akan mereset izin khusus agar selaras dengan jabatan baru.
              </FieldDescription>
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field name="employeeCode">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="edit-mem-code">Kode karyawan</FieldLabel>
              <Input
                id="edit-mem-code"
                name="employeeCode"
                autoComplete="off"
                spellCheck={false}
                placeholder="Contoh: KSR-01…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="jobTitle">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="edit-mem-title">Posisi</FieldLabel>
              <Input
                id="edit-mem-title"
                name="jobTitle"
                autoComplete="organization-title"
                placeholder="Contoh: Kasir Shift Pagi…"
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
          )}
        </form.Field>
      </div>
      <form.Field name="isActive">
        {(field) => (
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
            <Checkbox
              disabled={isSelf}
              checked={field.state.value}
              onCheckedChange={(next) => field.handleChange(Boolean(next))}
            />
            <span>Akun aktif dan diizinkan masuk ke toko ini</span>
          </label>
        )}
      </form.Field>
    </>
  )
}

export function EditMemberSheet(props: {
  member: MemberItem | null
  roles: readonly RoleItem[]
  actorUserId: string
  actorPermissions: readonly Permission[]
  actorIsOwner: boolean
  pending: boolean
  onClose: () => void
  onSave: (memberId: string, payload: UpdateMemberPayload) => Promise<void>
}) {
  const { member, roles, actorUserId, actorPermissions, actorIsOwner, pending, onClose, onSave } =
    props
  const form = useEditMemberForm(member, onSave, onClose)

  useEffect(() => {
    if (!member) return
    form.reset({
      roleId: member.roleId,
      employeeCode: member.employeeCode ?? '',
      jobTitle: member.jobTitle ?? '',
      isActive: member.isActive,
      extraPermissions: member.extraPermissions
    })
  }, [form, member])

  return (
    <FormSheetFrame
      open={Boolean(member)}
      onOpenChange={(next) => !next && onClose()}
      title={member ? `Ubah karyawan: ${member.name}` : 'Ubah karyawan'}
      description="Perbarui jabatan, kode karyawan, status aktif, atau izin khusus."
      submitLabel="Simpan Perubahan"
      pending={pending}
      size="lg"
      onSubmit={() => void form.handleSubmit()}
    >
      <EditMemberFields form={form} roles={roles} isSelf={member?.userId === actorUserId} />
      <form.Subscribe selector={(s) => s.values}>
        {(vals) => (
          <MemberOverrideMatrix
            role={roles.find((r) => r.id === vals.roleId)}
            overrides={vals.extraPermissions}
            actorPermissions={actorPermissions}
            actorIsOwner={actorIsOwner}
            onChange={(next) => form.setFieldValue('extraPermissions', next)}
          />
        )}
      </form.Subscribe>
    </FormSheetFrame>
  )
}
