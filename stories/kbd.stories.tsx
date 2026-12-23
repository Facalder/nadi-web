import { Kbd, KbdGroup } from '@/components/ui/kbd'

export const PintasanPapanKetik = () => {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between text-sm">
        <span>Pembayaran Cepat</span>
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <Kbd>Enter</Kbd>
        </KbdGroup>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span>Cari Produk</span>
        <Kbd>F2</Kbd>
      </div>
    </div>
  )
}
