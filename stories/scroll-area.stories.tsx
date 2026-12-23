import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'

const DAFTAR_CABANG = [
  'Bandung Selatan',
  'Bandung Utara',
  'Jakarta Pusat',
  'Jakarta Selatan',
  'Surabaya Timur',
  'Semarang Kota',
  'Yogyakarta Utara',
  'Malang Raya'
]

export const AreaGulir = () => {
  return (
    <ScrollArea className="mx-auto h-52 max-w-xs rounded-2xl border border-border bg-card">
      <div className="flex flex-col p-4">
        <span className="type-label mb-2">Pilih Cabang</span>
        {DAFTAR_CABANG.map((cabang, index) => (
          <div key={cabang}>
            <div className="py-2 text-sm">{cabang}</div>
            {index < DAFTAR_CABANG.length - 1 ? <Separator /> : null}
          </div>
        ))}
      </div>
    </ScrollArea>
  )
}
