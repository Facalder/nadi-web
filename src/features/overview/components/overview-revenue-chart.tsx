'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'
import { formatIdr, formatIdrCompact } from '@/shared/format'
import type { DailyChartPoint } from '../types'

const REVENUE_CHART_CONFIG = {
  revenue: {
    label: 'Omzet bersih',
    color: 'var(--chart-1)'
  }
} satisfies ChartConfig

export function OverviewRevenueChart({ data }: { data: DailyChartPoint[] }) {
  return (
    <ChartContainer config={REVENUE_CHART_CONFIG} className="h-64 w-full sm:h-72">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={13} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={84}
          fontSize={13}
          tickFormatter={(value) => formatIdrCompact(Number(value))}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--accent)', opacity: 0.45 }}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => {
                const units = Number(item?.payload?.unitsSold ?? 0)
                return (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">{units} barang terjual</span>
                    <span className="type-numeric font-semibold text-foreground">
                      {formatIdr(Number(value))}
                    </span>
                  </div>
                )
              }}
            />
          }
        />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[8, 8, 2, 2]} maxBarSize={44} />
      </BarChart>
    </ChartContainer>
  )
}
