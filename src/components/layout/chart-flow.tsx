'use client'

import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts'
import { FLOW_SERIES } from '@/components/layout/chart-series'
import { ChartTooltipRow } from '@/components/layout/chart-tooltip-row'
import { usePrefersReducedMotion } from '@/components/layout/use-reduced-motion'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { axisScale } from '@/shared/chart-insights'
import { formatIdr, formatNumberId } from '@/shared/format'

export type FlowDatum = {
  key: string
  label: string
  detail: string
  inflowIdr: number
  outflowIdr: number
}

export default function ChartFlow({
  data,
  visible,
  ariaLabel,
  colorOverride
}: {
  data: FlowDatum[]
  visible: readonly string[]
  ariaLabel: string
  colorOverride?: string
}) {
  const reducedMotion = usePrefersReducedMotion()
  const singleColor = visible.length === 1 ? colorOverride : undefined
  const config = Object.fromEntries(
    FLOW_SERIES.map((series) => [
      series.key,
      { label: series.label, color: singleColor ?? series.color }
    ])
  )
  const points = data.map((point) => ({
    ...point,
    inflow: point.inflowIdr,
    outflow: -point.outflowIdr
  }))
  const max = Math.max(0, ...data.map((point) => Math.max(point.inflowIdr, point.outflowIdr)))
  const scale = axisScale(max, 'rupiah')
  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted-foreground">{scale.unit}</p>
      <ChartContainer config={config} className="aspect-auto min-h-0 w-full flex-1 touch-pan-y">
        <BarChart
          data={points}
          aria-label={ariaLabel.trim()}
          stackOffset="sign"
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
            tickFormatter={(value: number) => formatNumberId(Math.abs(value) / scale.divisor)}
          />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            isAnimationActive={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => (payload?.[0]?.payload as FlowDatum)?.detail}
                formatter={(value, name) => (
                  <ChartTooltipRow
                    label={String(config[String(name)]?.label)}
                    value={formatIdr(Math.abs(Number(value)))}
                    color={config[String(name)]?.color}
                  />
                )}
              />
            }
          />
          {FLOW_SERIES.filter((series) => visible.includes(series.key)).map((series) => (
            <Bar
              key={series.key}
              dataKey={series.key}
              stackId="flow"
              fill={`var(--color-${series.key})`}
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={!reducedMotion}
              animationDuration={380}
              animationEasing="ease-out"
            />
          ))}
        </BarChart>
      </ChartContainer>
    </div>
  )
}
