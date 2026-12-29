'use client'

import { useRef } from 'react'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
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
import { buildNamedCode } from '@/shared/code-generator'
import { APP_CONSTANTS } from '@/shared/constants'
import { provisionMemberFormSchema } from '@/shared/ops-schemas'
import type { MemberItem, ProvisionMemberPayload, RoleItem } from '../types'
import type { ProvisionedCredentials } from './member-credentials-dialogs'

function useAddMemberForm(
  onAdd: (p: ProvisionMemberPayload) => Promise<MemberItem>,
  onCreated: (creds: ProvisionedCredentials) => void
) {
  return useForm({
    defaultValues: {
      name: '',
      email: '',
      temporaryPassword: '',
      roleId: '',
      employeeCode: '',
      jobTitle: ''
    },
    validators: { onChange: provisionMemberFormSchema, onSubmit: provisionMemberFormSchema },
    onSubmit: async ({ value, formApi }) => {
      const created = await onAdd({
        name: value.name.trim(),
        email: value.email.trim() || undefined,
        temporaryPassword: value.temporaryPassword,
        roleId: value.roleId,
        employeeCode: value.employeeCode.trim().toUpperCase() || null,
        jobTitle: value.jobTitle.trim() || null
      })
      const passwordCopy = value.temporaryPassword
      formApi.reset()
      onCreated({ name: created.name, email: created.email, temporaryPassword: passwordCopy })
    }
  })
}

function AddMemberExtraFields({
  form,
  codeTouchedRef
}: {
  form: ReturnType<typeof useAddMemberForm>
  codeTouchedRef: React.MutableRefObject<boolean>
}) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4">
        <form.Field name="employeeCode">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="mem-code">Kode karyawan</FieldLabel>
              <Input
                id="mem-code"
                name="employeeCode"
                autoComplete="off"
                spellCheck={false}
                placeholder="Otomatis, mis. KRY-01-RINA…"
                value={field.state.value}
                onChange={(e) => {
                  const next = e.target.value.toUpperCase()
                  codeTouchedRef.current = next.trim().length > 0
                  field.handleChange(next)
                }}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="jobTitle">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="mem-title">Posisi (opsional)</FieldLabel>
              <Input
                id="mem-title"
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
      <form.Field name="temporaryPassword">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="mem-pass">Kata sandi sementara</FieldLabel>
              <Input
                id="mem-pass"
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
    </>
  )
}

function AddMemberFields({
  form,
  roles,
  codeTouchedRef
}: {
  form: ReturnType<typeof useAddMemberForm>
  roles: readonly RoleItem[]
  codeTouchedRef: React.MutableRefObject<boolean>
}) {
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
              <FieldLabel htmlFor="mem-name">Nama lengkap</FieldLabel>
              <Input
                id="mem-name"
                name="name"
                autoComplete="name"
                placeholder="Contoh: Rina Wijaya…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => {
                  const nextName = e.target.value
                  field.handleChange(nextName)
                  if (!codeTouchedRef.current) {
                    form.setFieldValue('employeeCode', buildNamedCode('KRY', nextName, 1))
                  }
                }}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="email">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="mem-email">Email (opsional)</FieldLabel>
              <Input
                id="mem-email"
                name="email"
                type="email"
                autoComplete="off"
                spellCheck={false}
                placeholder="Kosongkan untuk ID login otomatis…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              <FieldDescription>
                Jika kosong, sistem membuatkan ID masuk otomatis untuk kasir.
              </FieldDescription>
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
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
                  field.handleBlur()
                }}
              >
                <SelectTrigger aria-label="Jabatan" className="w-full">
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
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <AddMemberExtraFields form={form} codeTouchedRef={codeTouchedRef} />
    </>
  )
}

export function AddMemberSheet({
  open,
  onOpenChange,
  roles,
  pending,
  onAdd,
  onCreated
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  roles: readonly RoleItem[]
  pending: boolean
  onAdd: (p: ProvisionMemberPayload) => Promise<MemberItem>
  onCreated: (creds: ProvisionedCredentials) => void
}) {
  const codeTouchedRef = useRef(false)
  const form = useAddMemberForm(onAdd, (creds) => {
    codeTouchedRef.current = false
    onOpenChange(false)
    onCreated(creds)
  })
  return (
    <FormSheetFrame
      open={open}
      onOpenChange={(next) => {
        if (!next) codeTouchedRef.current = false
        onOpenChange(next)
      }}
      title="Tambah karyawan baru"
      description="Karyawan wajib mengganti kata sandi saat pertama masuk."
      submitLabel="Buat Akun"
      pendingLabel="Membuat…"
      pending={pending}
      form={form}
    >
      <AddMemberFields form={form} roles={roles} codeTouchedRef={codeTouchedRef} />
    </FormSheetFrame>
  )
}
