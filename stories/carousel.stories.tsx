import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious
} from '@/components/ui/carousel'

const PROMO_SLIDES = [
  { title: 'Paket Kopi Pagi', detail: 'Diskon 15% untuk pembelian 2 gelas sebelum pukul 10:00.' },
  { title: 'Bundling Roti Sourdough', detail: 'Tambahan potongan Rp 8.000 dengan minuman dingin.' },
  { title: 'Stok Biji Sangrai Baru', detail: 'Pengiriman batch Desember siap di rak kasir utama.' }
]

export const GeserKartu = () => {
  return (
    <div className="mx-auto max-w-md px-12">
      <Carousel>
        <CarouselContent>
          {PROMO_SLIDES.map((slide) => (
            <CarouselItem key={slide.title}>
              <Card>
                <CardHeader>
                  <CardTitle>{slide.title}</CardTitle>
                  <CardDescription>{slide.detail}</CardDescription>
                </CardHeader>
                <CardContent>
                  <span className="type-mono text-xs text-muted-foreground">Katalog Aktif POS</span>
                </CardContent>
              </Card>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  )
}
