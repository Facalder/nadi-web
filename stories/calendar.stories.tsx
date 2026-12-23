import { useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { Calendar } from '@/components/ui/calendar'

export const PilihTanggal = () => {
  const [selected, setSelected] = useState<Date | undefined>(new Date(2026, 11, 23))

  return (
    <div className="mx-auto flex w-fit flex-col items-center gap-2.5">
      <Calendar mode="single" selected={selected} onSelect={setSelected} />
      <p className="type-caption text-muted-foreground">
        Tanggal laporan: {selected ? selected.toLocaleDateString('id-ID') : 'Belum dipilih'}
      </p>
    </div>
  )
}

export const RentangTanggal = () => {
  const [range, setRange] = useState<DateRange | undefined>({
    from: new Date(2026, 11, 14),
    to: new Date(2026, 11, 23)
  })

  return (
    <div className="mx-auto flex w-fit flex-col items-center gap-2.5">
      <Calendar mode="range" selected={range} onSelect={setRange} />
      <p className="type-caption text-muted-foreground">
        Periode:{' '}
        {range?.from
          ? `${range.from.toLocaleDateString('id-ID')} – ${range.to ? range.to.toLocaleDateString('id-ID') : '…'}`
          : 'Belum dipilih'}
      </p>
    </div>
  )
}

export const PemilihBulanTahun = () => {
  const [selected, setSelected] = useState<Date | undefined>(new Date(2026, 11, 23))

  return (
    <div className="mx-auto flex w-fit flex-col items-center gap-2.5">
      <Calendar mode="single" captionLayout="dropdown" selected={selected} onSelect={setSelected} />
      <p className="type-caption text-muted-foreground">
        Navigasi cepat bulan dan tahun untuk laporan historis.
      </p>
    </div>
  )
}
