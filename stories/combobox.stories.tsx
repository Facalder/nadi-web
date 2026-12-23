import { useState } from 'react'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList
} from '@/components/ui/combobox'

const PEMASOK = [
  'PT Kopi Nusantara Sejahtera',
  'CV Susu Segar Lembang',
  'UD Kemasan Ramah Lingkungan',
  'PT Tepung Terigu Prima'
]

export const PencarianPemasok = () => {
  const [value, setValue] = useState<string | null>(PEMASOK[0])

  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-border bg-card p-4">
      <Combobox items={PEMASOK} value={value} onValueChange={setValue}>
        <ComboboxInput
          name="supplierLookup"
          autoComplete="off"
          placeholder="Cari nama pemasok…"
          showClear
        />
        <ComboboxContent>
          <ComboboxEmpty>Pemasok tidak ditemukan.</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
