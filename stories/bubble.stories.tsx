import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from '@/components/ui/bubble'

export const VarianGelembung = () => {
  return (
    <div className="mx-auto max-w-xl">
      <BubbleGroup>
        <Bubble variant="tinted" align="start">
          <BubbleContent>
            Apakah stok Kopi Arabika 250g perlu ditambah untuk akhir pekan?
          </BubbleContent>
        </Bubble>
        <Bubble variant="default" align="end">
          <BubbleContent>
            Ya, usulkan pembelian 40 bungkus dari pemasok utama sebelum pukul 16:00 WIB.
          </BubbleContent>
          <BubbleReactions side="bottom" align="end">
            <span className="type-caption px-1.5">Disetujui</span>
          </BubbleReactions>
        </Bubble>
        <Bubble variant="secondary" align="start">
          <BubbleContent>Draf PO-2026-0413 telah disiapkan.</BubbleContent>
        </Bubble>
        <Bubble variant="destructive" align="start">
          <BubbleContent>Gagal meneruskan pesan ke pemasok karena kuota penuh.</BubbleContent>
        </Bubble>
      </BubbleGroup>
    </div>
  )
}
