import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'

export const PilihanBawaan = () => {
  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-border bg-card p-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="ns-branch">Cabang Operasional</FieldLabel>
          <NativeSelect id="ns-branch" name="branchCode" size="lg" defaultValue="bdg">
            <NativeSelectOption value="bdg">Bandung Selatan</NativeSelectOption>
            <NativeSelectOption value="sby">Surabaya Timur</NativeSelectOption>
            <NativeSelectOption value="jkt">Jakarta Pusat</NativeSelectOption>
          </NativeSelect>
        </Field>
      </FieldGroup>
    </div>
  )
}
