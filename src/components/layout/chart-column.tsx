'use client'

import { Bar, BarChart, CartesianGrid, Rectangle, XAxis, YAxis, type BarShapeProps } from 'recharts'
import { ChartTooltipRow } from '@/components/layout/chart-tooltip-row'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { axisScale } from '@/shared/chart-insights'
import { formatNumberId } from '@/shared/format'

export type ColumnDatum = {
  key: string
  label: string
  detail: string
  value: number
  muted?: boolean
}

function ColumnShape(props: BarShapeProps) {
  const muted = (props.payload as ColumnDatum | undefined)?.muted
  return <Rectangle {...props} fillOpacity={muted ? 0.45 : 1} />
}

export default function ChartColumn({
  data,
  unit,
  seriesLabel,
  ariaLabel,
  formatValue
}: {
  data: ColumnDatum[]
  unit: string
  seriesLabel: string
  ariaLabel: string
  formatValue: (value: number) => string
}) {
  const scale = axisScale(Math.max(0, ...data.map((point) => point.value)), unit)
  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted-foreground">{scale.unit}</p>
      <ChartContainer
        config={{ value: { label: seriesLabel, color: 'var(--chart-1)' } }}
        className="aspect-auto min-h-0 w-full flex-1 touch-pan-y"
      >
        <BarChart
          data={data}
          aria-label={ariaLabel.trim()}
          margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={12}
            interval="preserveStartEnd"
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width="auto"
            allowDecimals={unit === 'rupiah'}
            tickFormatter={(value: number) => formatNumberId(value / scale.divisor)}
          />
          <ChartTooltip
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => (payload?.[0]?.payload as ColumnDatum)?.detail}
                formatter={(value) => (
                  <ChartTooltipRow label={seriesLabel} value={formatValue(Number(value))} />
                )}
              />
            }
          />
          <Bar
            dataKey="value"
            fill="var(--color-value)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
            shape={ColumnShape}
          />
        </BarChart>
      </ChartContainer>
    </div>
  )
}
