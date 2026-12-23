import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'

export const AreaTeksCatatan = () => {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="ta-note">Catatan Pengiriman PO</FieldLabel>
          <Textarea
            id="ta-note"
            name="deliveryNote"
            autoComplete="off"
            placeholder="Tambahkan instruksi pengiriman untuk pemasok…"
          />
          <FieldDescription>
            Catatan tercetak pada surat jalan yang diterima gudang cabang.
          </FieldDescription>
        </Field>
      </FieldGroup>
    </div>
  )
}
