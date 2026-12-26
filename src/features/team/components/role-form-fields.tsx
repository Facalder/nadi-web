'use client'

import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RupiahField } from '@/components/layout/rupiah-input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { ROUTES } from '@/shared/routes'
import type { RoleFormApi } from './role-form-sheet'

function parseOptionalLimit(raw: string, max?: number): number {
  const trimmed = raw.trim()
  if (trimmed === '') return -1
  const parsed = Math.trunc(Number(trimmed))
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return max !== undefined ? Math.min(max, parsed) : parsed
}

export function RoleIdentityFields({ form, isSystem }: { form: RoleFormApi; isSystem: boolean }) {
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
      <form.Field name="slug">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="role-slug">Alamat URL dashboard</FieldLabel>
              <Input
                id="role-slug"
                name="slug"
                autoComplete="off"
                disabled={isSystem}
                placeholder="Contoh: kepala-dapur…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value.toLowerCase())}
              />
              <FieldDescription>
                {isSystem
                  ? 'Alamat jabatan bawaan dikunci sistem.'
                  : `Tampil di ${ROUTES.DASHBOARD}/${field.state.value.trim() || 'nama-jabatan'}. Kosongkan agar dibuat otomatis.`}
              </FieldDescription>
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

export function RoleLimitsFields({ form }: { form: RoleFormApi }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <form.Field name="maxPoAmountIdr">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <RupiahField
              id="role-max-po"
              name="maxPoAmountIdr"
              label="Batas belanja stok"
              placeholder="Kosongkan untuk ikut aturan toko…"
              description="Kosongkan agar otomatis mengikuti batas belanja stok toko."
              error={err}
              value={field.state.value < 0 ? null : field.state.value}
              onBlur={field.handleBlur}
              onValueChange={(next) => field.handleChange(next ?? -1)}
            />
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
