'use client'

import { Bar, BarChart, CartesianGrid, Rectangle, XAxis, YAxis, type BarShapeProps } from 'recharts'
import { ChartTooltipRow } from '@/components/layout/chart-tooltip-row'
import { usePrefersReducedMotion } from '@/components/layout/use-reduced-motion'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { axisScale } from '@/shared/chart-insights'
import { formatNumberId } from '@/shared/format'

export type ColumnDatum = {
  key: string
  label: string
  detail: string
  value: number
  muted?: boolean
  color?: string
}

function ColumnShape(props: BarShapeProps & { hasOnlyMuted?: boolean }) {
  const datum = props.payload as ColumnDatum | undefined
  const mutedOpacity = props.hasOnlyMuted ? 0.85 : 0.62
  return (
    <Rectangle
      {...props}
      fill={datum?.color ?? props.fill}
      fillOpacity={datum?.muted ? mutedOpacity : 1}
      className="transition-[fill,fill-opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
    />
  )
}

export default function ChartColumn({
  data,
  unit,
  seriesLabel,
  ariaLabel,
  formatValue,
  color = 'var(--chart-1)'
}: {
  data: ColumnDatum[]
  unit: string
  seriesLabel: string
  ariaLabel: string
  formatValue: (value: number) => string
  color?: string
}) {
  const reducedMotion = usePrefersReducedMotion()
  const scale = axisScale(Math.max(0, ...data.map((point) => point.value)), unit)
  const hasOnlyMuted = !data.some((point) => point.value > 0 && !point.muted)
  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted-foreground">{scale.unit}</p>
      <ChartContainer
        config={{ value: { label: seriesLabel, color } }}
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
                formatter={(value, _name, item) => {
                  const datum = item?.payload as ColumnDatum | undefined
                  return (
                    <ChartTooltipRow
                      label={seriesLabel}
                      value={formatValue(Number(value))}
                      color={datum?.color ?? color}
                    />
                  )
                }}
              />
            }
          />
          <Bar
            dataKey="value"
            fill={color}
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
            isAnimationActive={!reducedMotion}
            animationDuration={380}
            animationEasing="ease-out"
            shape={(props: BarShapeProps) => <ColumnShape {...props} hasOnlyMuted={hasOnlyMuted} />}
          />
        </BarChart>
      </ChartContainer>
    </div>
  )
}
