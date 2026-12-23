import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'

export const KartuPratinjau = () => {
  return (
    <div className="mx-auto flex max-w-sm justify-center py-8">
      <HoverCard>
        <HoverCardTrigger render={<Button variant="link" />}>
          @pemasok-kopi-nusantara
        </HoverCardTrigger>
        <HoverCardContent>
          <div className="flex flex-col gap-1.5">
            <span className="font-heading text-base font-semibold">PT Kopi Nusantara</span>
            <p className="type-body-sm text-muted-foreground">
              Rata-rata waktu kirim 2 hari kerja dengan tingkat pemenuhan pesanan 98%.
            </p>
            <span className="type-mono text-xs text-muted-foreground">ID: SUP-2026-004</span>
          </div>
        </HoverCardContent>
      </HoverCard>
    </div>
  )
}
