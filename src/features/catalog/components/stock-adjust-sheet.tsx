'use client'

import { useEffect } from 'react'
import { useForm } from '@tanstack/react-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { getFirstFieldError } from '@/lib/form-helpers'
import { stockAdjustFormSchema } from '@/shared/catalog-schemas'
import type { ProductItem } from '../types'

export function StockAdjustSheet({
  product,
  onOpenChange,
  pending,
  onAdjust
}: {
  product: ProductItem | null
  onOpenChange: (open: boolean) => void
  pending: boolean
  onAdjust: (id: string, qtyDelta: number, reason?: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { qtyDelta: 0, reason: '' },
    validators: { onSubmit: stockAdjustFormSchema },
    onSubmit: async ({ value }) => {
      if (!product) return
      await onAdjust(product.id, value.qtyDelta, value.reason.trim() || undefined)
      onOpenChange(false)
    }
  })

  useEffect(() => {
    if (product) form.reset({ qtyDelta: 0, reason: '' })
  }, [form, product])

  return (
    <Sheet open={Boolean(product)} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Ubah stok: {product?.name ?? ''}</SheetTitle>
          <SheetDescription>
            Stok saat ini: {product?.stockQty ?? 0} {product?.unit ?? 'pcs'}. Pakai angka positif
            untuk menambah, atau minus untuk mengurangi.
          </SheetDescription>
        </SheetHeader>
        <form
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-1 flex-col gap-4 p-5">
            <form.Field name="qtyDelta">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isTouched || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="adj-delta">Perubahan jumlah</FieldLabel>
                    <Input
                      id="adj-delta"
                      name="qtyDelta"
                      type="number"
                      autoComplete="off"
                      placeholder="Contoh: 10 atau -3…"
                      value={field.state.value}
                      onChange={(e) =>
                        field.handleChange(e.target.value === '' ? 0 : Number(e.target.value))
                      }
                      aria-invalid={Boolean(err)}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
            <form.Field name="reason">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="adj-reason">Alasan (opsional)</FieldLabel>
                  <Input
                    id="adj-reason"
                    name="reason"
                    autoComplete="off"
                    placeholder="Contoh: hitung ulang gudang…"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </Field>
              )}
            </form.Field>
          </div>
          <SheetFooter className="flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Menyimpan…' : 'Simpan Stok'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
