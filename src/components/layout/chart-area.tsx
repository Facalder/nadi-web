'use client'

import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import type { ColumnDatum } from '@/components/layout/chart-column'
import { ChartTooltipRow } from '@/components/layout/chart-tooltip-row'
import { usePrefersReducedMotion } from '@/components/layout/use-reduced-motion'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { axisScale } from '@/shared/chart-insights'
import { formatNumberId } from '@/shared/format'

type DotRenderProps = {
  cx?: number
  cy?: number
  payload?: ColumnDatum
}

export default function ChartArea({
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
  const gradientId = `area-${useId().replace(/:/g, '')}`
  const scale = axisScale(Math.max(0, ...data.map((point) => point.value)), unit)
  const showAllDots = data.length <= 14

  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted-foreground">{scale.unit}</p>
      <ChartContainer
        config={{ value: { label: seriesLabel, color } }}
        className="aspect-auto min-h-0 w-full flex-1 touch-pan-y"
      >
        <AreaChart
          data={data}
          aria-label={ariaLabel.trim()}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.28} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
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
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            isAnimationActive={!reducedMotion}
            animationDuration={420}
            animationEasing="ease-out"
            activeDot={{ r: 5, fill: color, stroke: 'var(--card)', strokeWidth: 2 }}
            dot={(props: DotRenderProps) => {
              const cx = props.cx ?? 0
              const cy = props.cy ?? 0
              const value = props.payload?.value ?? 0
              if (!showAllDots && value <= 0) return <g key={`${cx}-${cy}`} />
              return (
                <circle
                  key={`${cx}-${cy}`}
                  cx={cx}
                  cy={cy}
                  r={value > 0 ? 4 : 2}
                  fill={props.payload?.color ?? color}
                  fillOpacity={props.payload?.muted ? 0.75 : value > 0 ? 1 : 0.35}
                  stroke="var(--card)"
                  strokeWidth={1.5}
                  className="transition-[fill,fill-opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
                />
              )
            }}
          />
        </AreaChart>
      </ChartContainer>
    </div>
  )
}
