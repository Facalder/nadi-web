import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'

const DATA_PENJUALAN = [
  { hari: 'Sen', tunai: 4200, qris: 5600, kartu: 2400, voucher: 1650 },
  { hari: 'Sel', tunai: 3900, qris: 6100, kartu: 2800, voucher: 1850 },
  { hari: 'Rab', tunai: 4500, qris: 6400, kartu: 3100, voucher: 2100 },
  { hari: 'Kam', tunai: 4100, qris: 5900, kartu: 2700, voucher: 1950 },
  { hari: 'Jum', tunai: 5200, qris: 7800, kartu: 3500, voucher: 2600 }
]

const CHART_CONFIG = {
  tunai: { label: 'Tunai (Electric Blue)', color: 'var(--chart-1)' },
  qris: { label: 'QRIS (Rose)', color: 'var(--chart-2)' },
  kartu: { label: 'Kartu (Sapphire)', color: 'var(--chart-3)' },
  voucher: { label: 'Voucher (Fairy Tale)', color: 'var(--chart-4)' }
} satisfies ChartConfig

export const PaletFairyTaleDanBiru = () => {
  return (
    <div className="mx-auto max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Penjualan Mingguan per Kanal Pembayaran</CardTitle>
          <CardDescription>
            Palet warna Electric Blue, Rose, Sapphire, dan Fairy Tale dalam ribuan rupiah.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={CHART_CONFIG} className="min-h-72 w-full">
            <BarChart accessibilityLayer data={DATA_PENJUALAN}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="hari" tickLine={false} tickMargin={8} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={44} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="tunai" fill="var(--color-tunai)" radius={6} />
              <Bar dataKey="qris" fill="var(--color-qris)" radius={6} />
              <Bar dataKey="kartu" fill="var(--color-kartu)" radius={6} />
              <Bar
                dataKey="voucher"
                fill="var(--color-voucher)"
                stroke="var(--chart-2)"
                strokeWidth={1}
                radius={6}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}
