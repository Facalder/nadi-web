'use client'

import { Item } from '@/components/ui/item'
import { useForm } from '@tanstack/react-form'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getFirstFieldError } from '@/lib/form-helpers'
import { quickCustomerFormSchema } from '@/shared/catalog-schemas'
import { formatRelativeVisitId, maskPhoneLast4 } from '@/shared/phone'
import type { PosCustomerItem } from '../types'

export function QuickRegisterForm({
  initialName,
  pending,
  onCancel,
  onCreate
}: {
  initialName: string
  pending: boolean
  onCancel: () => void
  onCreate: (payload: { fullName: string; phone: string }) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { fullName: initialName, phone: '' },
    validators: { onChange: quickCustomerFormSchema, onSubmit: quickCustomerFormSchema },
    onSubmit: async ({ value }) => {
      await onCreate({ fullName: value.fullName.trim(), phone: value.phone.trim() })
    }
  })

  return (
    <Item
      variant="outline"
      render={
        <form
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        />
      }
      className="flex-nowrap items-stretch flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
    >
      <p className="text-xs font-semibold text-foreground">Daftar Pelanggan Baru (CRM)</p>
      <form.Field name="fullName">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="pos-quick-cust-name">Nama pelanggan</FieldLabel>
              <Input
                id="pos-quick-cust-name"
                name="fullName"
                autoComplete="off"
                placeholder="Nama pelanggan…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="phone">
        {(field) => {
          const err = getFirstFieldError(
            field.state.meta.errors,
            field.state.meta.isBlurred || form.state.submissionAttempts > 0
          )
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="pos-quick-cust-phone">No. WA/HP (wajib)</FieldLabel>
              <Input
                id="pos-quick-cust-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="081234567890…"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {err && <FieldError>{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan…' : 'Simpan & Pilih'}
        </Button>
      </div>
    </Item>
  )
}

export function CustomerOptionList({
  matches,
  hasDuplicateNames,
  onSelect
}: {
  matches: readonly PosCustomerItem[]
  hasDuplicateNames: boolean
  onSelect: (customer: PosCustomerItem) => void
}) {
  if (matches.length === 0) {
    return (
      <p className="px-2 py-3 text-center text-xs text-muted-foreground">
        Tidak ditemukan di daftar pelanggan terdaftar.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      {hasDuplicateNames && (
        <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-xs text-foreground">
          <WarningCircleIcon
            weight="duotone"
            className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <span>Ada nama yang sama. Cocokkan 4 digit terakhir No. WA atau riwayat kunjungan.</span>
        </div>
      )}
      <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto scroll-contain">
        {matches.map((customer) => {
          const masked = maskPhoneLast4(customer.phone)
          return (
            <li key={customer.id}>
              <Button
                variant="ghost"
                type="button"
                onClick={() => onSelect(customer)}
                className="h-auto shrink items-start justify-start gap-0 p-0 font-normal whitespace-normal flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-accent active:scale-[0.99] active:duration-75 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-foreground">
                    {customer.fullName}
                  </span>
                  {masked ? (
                    <Badge variant="secondary" className="type-mono shrink-0 text-xs">
                      {masked}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="shrink-0 text-xs">
                      Belum ada WA · {customer.maskCode}
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {customer.totalOrdersCount}× transaksi ·{' '}
                  {formatRelativeVisitId(customer.lastTransactionAt)}
                </span>
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
