import { Separator } from '@/components/ui/separator'

export const Pemisah = () => {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div>
        <span className="type-label">Ringkasan Penjualan</span>
        <p className="type-body-sm text-muted-foreground">Data shift pagi dan siang hari ini.</p>
      </div>
      <Separator />
      <div className="flex h-6 items-center gap-4 text-sm">
        <span>Tunai</span>
        <Separator orientation="vertical" />
        <span>QRIS</span>
        <Separator orientation="vertical" />
        <span>Kartu</span>
      </div>
    </div>
  )
}
