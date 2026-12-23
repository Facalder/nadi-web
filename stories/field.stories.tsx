import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export const ValidasiKolom = () => {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="field-sku">Kode SKU Barang</FieldLabel>
          <Input
            id="field-sku"
            name="skuCode"
            autoComplete="off"
            placeholder="Contoh: KP-AR-250…"
          />
          <FieldDescription>Gunakan huruf kapital dan tanda hubung tanpa spasi.</FieldDescription>
        </Field>

        <Field data-invalid="true">
          <FieldLabel htmlFor="field-min-stock">Batas Stok Aman</FieldLabel>
          <Input
            id="field-min-stock"
            name="minStock"
            autoComplete="off"
            aria-invalid="true"
            defaultValue="-5"
            placeholder="Minimal 1 unit…"
          />
          <FieldError>Batas stok aman wajib bernilai 1 unit atau lebih.</FieldError>
        </Field>
      </FieldGroup>
    </div>
  )
}
