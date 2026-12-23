import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export const UkuranDanStatus = () => {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="in-sm">Ukuran SM (32px)</FieldLabel>
          <Input id="in-sm" size="sm" name="inputSm" autoComplete="off" placeholder="Cari SKU…" />
        </Field>
        <Field>
          <FieldLabel htmlFor="in-def">Ukuran Default (36px)</FieldLabel>
          <Input
            id="in-def"
            size="default"
            name="inputDef"
            autoComplete="off"
            placeholder="Masukkan nama produk…"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="in-lg">Ukuran LG (44px)</FieldLabel>
          <Input
            id="in-lg"
            size="lg"
            name="inputLg"
            autoComplete="off"
            placeholder="Masukkan nominal bayar…"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="in-err">Status Error</FieldLabel>
          <Input
            id="in-err"
            name="inputErr"
            autoComplete="off"
            aria-invalid="true"
            defaultValue="0"
            placeholder="Nominal wajib lebih dari nol…"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="in-dis">Status Nonaktif</FieldLabel>
          <Input
            id="in-dis"
            name="inputDis"
            autoComplete="off"
            disabled
            defaultValue="CAB-BDG-01"
            placeholder="Kode cabang…"
          />
        </Field>
      </FieldGroup>
    </div>
  )
}
