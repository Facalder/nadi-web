'use client'

import { useEffect, useRef } from 'react'
import { Label } from '@/components/ui/label'
import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { NumberStepperField } from '@/components/layout/number-stepper-field'
import { RupiahField } from '@/components/layout/rupiah-input'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { focusFirstInvalidField, getFirstFieldError } from '@/lib/form-helpers'
import { purchaseOrderFormSchema } from '@/shared/catalog-schemas'
import type { PoPrefill } from '../hooks/use-po-draft'
import type { CreatePoPayload, ProductItem, SupplierItem } from '../types'

function usePoForm(
  onCreate: (p: CreatePoPayload) => Promise<void>,
  onClose: () => void,
  prefill: PoPrefill | undefined
) {
  return useForm({
    defaultValues: {
      supplierId: prefill?.supplierId ?? '',
      expectedAt: '',
      notes: '',
      issueNow: true,
      productId: prefill?.productId ?? '',
      qtyOrdered: prefill?.qtyOrdered ?? 10,
      unitCostIdr: prefill?.unitCostIdr ?? 0
    },
    validators: { onSubmit: purchaseOrderFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      focusFirstInvalidField([
        { id: 'po-supplier', errors: formApi.getFieldMeta('supplierId')?.errors ?? [] },
        { id: 'po-product', errors: formApi.getFieldMeta('productId')?.errors ?? [] },
        { id: 'po-qty', errors: formApi.getFieldMeta('qtyOrdered')?.errors ?? [] },
        { id: 'po-cost', errors: formApi.getFieldMeta('unitCostIdr')?.errors ?? [] }
      ])
    },
    onSubmit: async ({ value, formApi }) => {
      await onCreate({
        supplierId: value.supplierId,
        issueNow: value.issueNow,
        expectedAt: value.expectedAt
          ? new Date(`${value.expectedAt}T09:00:00`).toISOString()
          : null,
        notes: value.notes.trim() || null,
        items: [
          {
            productId: value.productId,
            qtyOrdered: value.qtyOrdered,
            unitCostIdr: value.unitCostIdr
          }
        ]
      })
      formApi.reset()
      onClose()
    }
  })
}

type OptionsStatus = 'pending' | 'error' | 'success'

function getEmptyMessage(status: OptionsStatus, noun: string, menuLabel: string): string {
  if (status === 'pending') return `Memuat ${noun}…`
  if (status === 'error') return `Daftar ${noun} gagal dimuat. Muat ulang halaman ini.`
  return `Belum ada ${noun}. Tambahkan dulu di menu ${menuLabel}.`
}

function PoSelectFields({
  form,
  suppliers,
  suppliersStatus,
  products,
  productsStatus
}: {
  form: ReturnType<typeof usePoForm>
  suppliers: readonly SupplierItem[]
  suppliersStatus: OptionsStatus
  products: readonly ProductItem[]
  productsStatus: OptionsStatus
}) {
  return (
    <>
      <form.Field name="supplierId">
        {(field) => {
          const err = getFirstFieldError(field.state.meta.errors, true)
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="po-supplier">Pemasok</FieldLabel>
              <Select value={field.state.value} onValueChange={(v) => v && field.handleChange(v)}>
                <SelectTrigger
                  id="po-supplier"
                  className="w-full"
                  aria-invalid={Boolean(err)}
                  aria-describedby={err ? 'po-supplier-error' : undefined}
                >
                  <SelectValue placeholder="Pilih pemasok…" />
                </SelectTrigger>
                <SelectContent
                  emptyMessage={getEmptyMessage(suppliersStatus, 'pemasok', 'Pemasok')}
                >
                  <SelectGroup>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {err && <FieldError id="po-supplier-error">{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="productId">
        {(field) => {
          const err = getFirstFieldError(field.state.meta.errors, true)
          return (
            <Field data-invalid={Boolean(err)}>
              <FieldLabel htmlFor="po-product">Bahan atau menu</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(v) => {
                  if (!v) return
                  field.handleChange(v)
                  const found = products.find((x) => x.id === v)
                  if (found) form.setFieldValue('unitCostIdr', found.costPriceIdr ?? 0)
                }}
              >
                <SelectTrigger
                  id="po-product"
                  className="w-full"
                  aria-invalid={Boolean(err)}
                  aria-describedby={err ? 'po-product-error' : undefined}
                >
                  <SelectValue placeholder="Pilih bahan atau menu…" />
                </SelectTrigger>
                <SelectContent
                  emptyMessage={getEmptyMessage(productsStatus, 'bahan atau menu', 'Menu & Stok')}
                >
                  <SelectGroup>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {err && <FieldError id="po-product-error">{err}</FieldError>}
            </Field>
          )
        }}
      </form.Field>
    </>
  )
}

export function PoFormSheet({
  open,
  onOpenChange,
  suppliers,
  suppliersStatus,
  products,
  productsStatus,
  pending,
  prefill,
  onCreate
}: {
  prefill?: PoPrefill
  open: boolean
  onOpenChange: (o: boolean) => void
  suppliers: readonly SupplierItem[]
  suppliersStatus: OptionsStatus
  products: readonly ProductItem[]
  productsStatus: OptionsStatus
  pending: boolean
  onCreate: (p: CreatePoPayload) => Promise<void>
}) {
  const form = usePoForm(onCreate, () => onOpenChange(false), prefill)
  const wasOpenRef = useRef(false)
  const hasPrefill = Boolean(prefill)
  const supplierId = prefill?.supplierId ?? ''
  const productId = prefill?.productId ?? ''
  const qtyOrdered = prefill?.qtyOrdered ?? 10
  const unitCostIdr = prefill?.unitCostIdr ?? 0

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current
    wasOpenRef.current = open
    if (!open || !hasPrefill) return
    if (justOpened || !form.state.isDirty) {
      form.reset({
        supplierId,
        expectedAt: '',
        notes: '',
        issueNow: true,
        productId,
        qtyOrdered,
        unitCostIdr
      })
    }
  }, [form, hasPrefill, open, productId, qtyOrdered, supplierId, unitCostIdr])

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Buat belanja stok"
      description="Pilih pemasok dan bahan atau menu yang ingin dibeli."
      submitLabel="Simpan Belanja Stok"
      pending={pending}
      form={form}
    >
      <PoSelectFields
        form={form}
        suppliers={suppliers}
        suppliersStatus={suppliersStatus}
        products={products}
        productsStatus={productsStatus}
      />
      <div className="grid grid-cols-1 gap-4">
        <form.Field name="qtyOrdered">
          {(field) => (
            <NumberStepperField
              label="Jumlah"
              error={getFirstFieldError(field.state.meta.errors, true)}
              id="po-qty"
              name="qtyOrdered"
              min={1}
              placeholder="10…"
              value={field.state.value}
              onValueChange={(next) => field.handleChange(next ?? 1)}
            />
          )}
        </form.Field>
        <form.Field name="unitCostIdr">
          {(field) => (
            <RupiahField
              label="Harga beli"
              error={getFirstFieldError(field.state.meta.errors, true)}
              id="po-cost"
              name="unitCostIdr"
              placeholder="10.000…"
              value={field.state.value}
              onValueChange={(next) => field.handleChange(next ?? 0)}
            />
          )}
        </form.Field>
      </div>
      <form.Field name="issueNow">
        {(field) => (
          <Label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-normal leading-snug">
            <Checkbox
              checked={field.state.value}
              onCheckedChange={(c) => field.handleChange(Boolean(c))}
            />
            <span>Langsung tandai Sudah Dikirim</span>
          </Label>
        )}
      </form.Field>
    </FormSheetFrame>
  )
}
