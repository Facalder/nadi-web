'use client'

import { useForm } from '@tanstack/react-form'
import { FormSheetFrame } from '@/components/layout/form-sheet-frame'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { purchaseOrderFormSchema } from '@/shared/catalog-schemas'
import type { CreatePoPayload, ProductItem, SupplierItem } from '../types'

function usePoForm(onCreate: (p: CreatePoPayload) => Promise<void>, onClose: () => void) {
  return useForm({
    defaultValues: {
      supplierId: '',
      expectedAt: '',
      notes: '',
      issueNow: true,
      productId: '',
      qtyOrdered: 10,
      unitCostIdr: 0
    },
    validators: { onSubmit: purchaseOrderFormSchema },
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
        {(field) => (
          <Field>
            <FieldLabel>Pemasok</FieldLabel>
            <Select value={field.state.value} onValueChange={(v) => v && field.handleChange(v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih pemasok…" />
              </SelectTrigger>
              <SelectContent emptyMessage={getEmptyMessage(suppliersStatus, 'pemasok', 'Pemasok')}>
                <SelectGroup>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      <form.Field name="productId">
        {(field) => (
          <Field>
            <FieldLabel>Barang</FieldLabel>
            <Select
              value={field.state.value}
              onValueChange={(v) => {
                if (!v) return
                field.handleChange(v)
                const found = products.find((x) => x.id === v)
                if (found) form.setFieldValue('unitCostIdr', found.costPriceIdr)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih barang…" />
              </SelectTrigger>
              <SelectContent
                emptyMessage={getEmptyMessage(productsStatus, 'barang', 'Barang & Stok')}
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
          </Field>
        )}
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
  onCreate
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  suppliers: readonly SupplierItem[]
  suppliersStatus: OptionsStatus
  products: readonly ProductItem[]
  productsStatus: OptionsStatus
  pending: boolean
  onCreate: (p: CreatePoPayload) => Promise<void>
}) {
  const form = usePoForm(onCreate, () => onOpenChange(false))

  return (
    <FormSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Buat pesanan stok (PO)"
      description="Pilih pemasok dan barang yang ingin dipesan."
      submitLabel="Simpan Pesanan"
      pending={pending}
      onSubmit={() => void form.handleSubmit()}
    >
      <PoSelectFields
        form={form}
        suppliers={suppliers}
        suppliersStatus={suppliersStatus}
        products={products}
        productsStatus={productsStatus}
      />
      <div className="grid grid-cols-2 gap-3">
        <form.Field name="qtyOrdered">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="po-qty">Jumlah</FieldLabel>
              <Input
                id="po-qty"
                name="qtyOrdered"
                type="number"
                min={1}
                autoComplete="off"
                placeholder="10…"
                value={field.state.value}
                onChange={(e) =>
                  field.handleChange(e.target.value === '' ? 1 : Number(e.target.value))
                }
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="unitCostIdr">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="po-cost">Harga beli (Rp)</FieldLabel>
              <Input
                id="po-cost"
                name="unitCostIdr"
                type="number"
                min={0}
                autoComplete="off"
                placeholder="10000…"
                value={field.state.value}
                onChange={(e) =>
                  field.handleChange(e.target.value === '' ? 0 : Number(e.target.value))
                }
              />
            </Field>
          )}
        </form.Field>
      </div>
      <form.Field name="issueNow">
        {(field) => (
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox
              checked={field.state.value}
              onCheckedChange={(c) => field.handleChange(Boolean(c))}
            />
            <span>Langsung tandai Sudah Dikirim</span>
          </label>
        )}
      </form.Field>
    </FormSheetFrame>
  )
}
