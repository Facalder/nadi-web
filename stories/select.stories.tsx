import { useState } from 'react'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

export const PilihanKustom = () => {
  const [branch, setBranch] = useState<string | null>('bdg')

  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-border bg-card p-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="select-branch">Cabang Tujuan</FieldLabel>
          <Select value={branch} onValueChange={setBranch}>
            <SelectTrigger id="select-branch" name="branchTarget" size="lg" className="w-full">
              <SelectValue placeholder="Pilih cabang…" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Daftar Cabang Aktif</SelectLabel>
                <SelectItem value="bdg">Bandung Selatan</SelectItem>
                <SelectItem value="jkt">Jakarta Pusat</SelectItem>
                <SelectItem value="sby">Surabaya Timur</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
    </div>
  )
}
