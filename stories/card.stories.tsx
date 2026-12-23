import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'

export const KartuOperasional = () => {
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Shift Kasir Pagi</CardTitle>
          <CardDescription>Cabang Bandung Selatan · 07:00 sampai 15:00 WIB</CardDescription>
          <CardAction>
            <Badge variant="default">Aktif</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="type-label text-muted-foreground">Total Penjualan</span>
            <span className="type-title type-numeric">Rp 8.420.000</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="type-body-sm text-muted-foreground">Jumlah Struk</span>
            <span className="type-mono text-sm">114 transaksi</span>
          </div>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button type="button" variant="outline">
            Riwayat
          </Button>
          <Button type="button">Tutup Shift</Button>
        </CardFooter>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Kartu Ringkas</CardTitle>
          <CardDescription>Varian size sm dengan padding rapat untuk metrik.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="type-body-sm text-muted-foreground">
            Menggunakan permukaan neutral bawaan shadcn (#F5F5F5) pada mode terang dan #171717 pada
            mode gelap.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
