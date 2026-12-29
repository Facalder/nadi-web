'use client'

import { CheckIcon } from '@phosphor-icons/react'
import { Cell, Pie, PieChart } from 'recharts'
import { chartBarClassAt, chartColorAt } from '@/components/layout/chart-series'
import { ChartTooltipRow } from '@/components/layout/chart-tooltip-row'
import { usePrefersReducedMotion } from '@/components/layout/use-reduced-motion'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Toggle } from '@/components/ui/toggle'
import { cn } from '@/lib/utils'

export type PieDatum = {
  id: string
  label: string
  value: number
  valueText: string
  detail?: string
  color?: string
  barClassName?: string
}

function PieLegendRow({
  item,
  percent,
  selected,
  barClassName
}: {
  item: PieDatum
  percent: number
  selected: boolean
  barClassName: string
}) {
  return (
    <span className="flex w-full min-w-0 items-center justify-between gap-2 text-left">
      <span className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-[3px]', barClassName)} />
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1 text-sm font-medium">
            {selected ? (
              <CheckIcon aria-hidden="true" weight="duotone" className="size-3.5 shrink-0" />
            ) : null}
            <span className="truncate">{item.label}</span>
          </span>
          {item.detail ? (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {item.detail}
            </span>
          ) : null}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end tabular-nums">
        <span className="text-sm font-medium text-foreground">{percent}%</span>
        <span className="text-xs text-muted-foreground">{item.valueText}</span>
      </span>
    </span>
  )
}

function PieLegend({
  items,
  total,
  selectedId,
  onSelect,
  ariaLabel
}: {
  items: PieDatum[]
  total: number
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  ariaLabel: string
}) {
  return (
    <ul aria-label={ariaLabel} className="flex w-full min-w-0 flex-1 flex-col gap-1">
      {items.map((item, index) => {
        const selected = item.id === selectedId
        const percent = total > 0 ? Math.round((item.value / total) * 100) : 0
        const barClassName = item.barClassName ?? chartBarClassAt(index)
        return (
          <li key={item.id}>
            {onSelect ? (
              <Toggle
                pressed={selected}
                onPressedChange={() => onSelect(selected ? null : item.id)}
                className={cn(
                  'h-auto min-h-11 w-full justify-start px-2 py-1.5 whitespace-normal transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200',
                  selectedId && !selected && 'opacity-45'
                )}
              >
                <PieLegendRow
                  item={item}
                  percent={percent}
                  selected={selected}
                  barClassName={barClassName}
                />
              </Toggle>
            ) : (
              <div className="px-2 py-1.5">
                <PieLegendRow
                  item={item}
                  percent={percent}
                  selected={false}
                  barClassName={barClassName}
                />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default function ChartPie({
  items,
  ariaLabel,
  totalLabel,
  totalValue,
  selectedId,
  onSelect
}: {
  items: PieDatum[]
  ariaLabel: string
  totalLabel: string
  totalValue: string
  selectedId?: string | null
  onSelect?: (id: string | null) => void
}) {
  const reducedMotion = usePrefersReducedMotion()
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const activeItem = selectedId ? items.find((item) => item.id === selectedId) : undefined
  const activePercent =
    activeItem && total > 0 ? `${Math.round((activeItem.value / total) * 100)}%` : null
  const chartData = items.map((item, index) => ({
    ...item,
    sliceColor: item.color ?? chartColorAt(index),
    percent: total > 0 ? Math.round((item.value / total) * 100) : 0
  }))
  const config = Object.fromEntries(
    chartData.map((item) => [item.id, { label: item.label, color: item.sliceColor }])
  )

  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-4 @md:flex-row @md:items-center">
        <div className="relative size-44 shrink-0">
          <div
            key={activeItem?.id ?? 'total'}
            className="chart-filter-enter pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center px-4 text-center"
          >
            <span className="max-w-full truncate text-xs text-muted-foreground">
              {activeItem ? activeItem.label : totalLabel}
            </span>
            <span className="type-numeric max-w-full truncate text-sm font-semibold text-foreground">
              {activeItem ? activePercent : totalValue}
            </span>
          </div>
          <ChartContainer config={config} className="relative z-10 aspect-square size-full">
            <PieChart aria-label={ariaLabel.trim()}>
              <ChartTooltip
                isAnimationActive={false}
                allowEscapeViewBox={{ x: true, y: true }}
                wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                content={
                  <ChartTooltipContent
                    hideLabel
                    className="w-max max-w-64"
                    formatter={(_value, _name, entry) => {
                      const datum = entry?.payload as (typeof chartData)[number] | undefined
                      if (!datum) return null
                      return (
                        <ChartTooltipRow
                          label={`${datum.label} (${datum.percent}%)`}
                          value={datum.valueText}
                          color={datum.sliceColor}
                        />
                      )
                    }}
                  />
                }
              />
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius="60%"
                outerRadius="88%"
                paddingAngle={chartData.length > 1 ? 2 : 0}
                cornerRadius={chartData.length > 1 ? 4 : 0}
                stroke="none"
                isAnimationActive={!reducedMotion}
                animationDuration={420}
                animationEasing="ease-out"
                className={onSelect ? 'cursor-pointer' : undefined}
                onClick={(entry: { id?: string; payload?: { id?: string } }) => {
                  const id = entry?.id ?? entry?.payload?.id
                  if (!onSelect || !id) return
                  onSelect(id === selectedId ? null : id)
                }}
              >
                {chartData.map((item) => (
                  <Cell
                    key={item.id}
                    fill={item.sliceColor}
                    fillOpacity={selectedId && item.id !== selectedId ? 0.35 : 1}
                    className="transition-[fill-opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)]"
                  />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
        </div>
        <PieLegend
          items={items}
          total={total}
          selectedId={selectedId}
          onSelect={onSelect}
          ariaLabel={ariaLabel}
        />
      </div>
    </div>
  )
}
