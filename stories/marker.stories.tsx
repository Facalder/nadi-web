import { CalendarCheckIcon, TagIcon } from '@phosphor-icons/react'
import { Marker, MarkerContent, MarkerIcon } from '@/components/ui/marker'

export const PenandaSeksi = () => {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 rounded-2xl border border-border bg-card p-4">
      <Marker variant="border">
        <MarkerIcon>
          <TagIcon aria-hidden="true" />
        </MarkerIcon>
        <MarkerContent>Daftar Item Pesanan Aktif</MarkerContent>
      </Marker>

      <Marker variant="separator">
        <MarkerIcon>
          <CalendarCheckIcon aria-hidden="true" />
        </MarkerIcon>
        <MarkerContent>Batas Akhir Shift 23 Des 2026</MarkerContent>
      </Marker>
    </div>
  )
}
