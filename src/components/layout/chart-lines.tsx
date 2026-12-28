'use client'

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { LINE_SERIES } from '@/components/layout/chart-series'
import { ChartTooltipRow } from '@/components/layout/chart-tooltip-row'
import { usePrefersReducedMotion } from '@/components/layout/use-reduced-motion'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { formatNumberId } from '@/shared/format'

export type LineDatum = {
  key: string
  label: string
  detail: string
  actual: number
  predicted: number
}

export default function ChartLines({
  data,
  visible,
  ariaLabel
}: {
  data: LineDatum[]
  visible: readonly string[]
  ariaLabel: string
}) {
  const reducedMotion = usePrefersReducedMotion()
  const config = Object.fromEntries(
    LINE_SERIES.map((series) => [series.key, { label: series.label, color: series.color }])
  )
  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted-foreground">porsi</p>
      <ChartContainer config={config} className="aspect-auto min-h-0 w-full flex-1 touch-pan-y">
        <LineChart
          data={data}
          aria-label={ariaLabel.trim()}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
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
            allowDecimals={false}
            tickFormatter={(value: number) => formatNumberId(value)}
          />
          <ChartTooltip
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => (payload?.[0]?.payload as LineDatum)?.detail}
                formatter={(value, name) => (
                  <ChartTooltipRow
                    label={String(config[String(name)]?.label)}
                    value={`${formatNumberId(Number(value))} porsi`}
                    color={config[String(name)]?.color}
                  />
                )}
              />
            }
          />
          {LINE_SERIES.filter((series) => visible.includes(series.key)).map((series) => (
            <Line
              key={series.key}
              type="linear"
              dataKey={series.key}
              stroke={`var(--color-${series.key})`}
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
              isAnimationActive={!reducedMotion}
              animationDuration={420}
              animationEasing="ease-out"
            />
          ))}
        </LineChart>
      </ChartContainer>
    </div>
  )
}
