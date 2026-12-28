'use client'

import { useState } from 'react'
import { ChartBarIcon, ChartLineIcon } from '@phosphor-icons/react'
import { AreaPlot, ColumnPlot } from '@/components/layout/chart-lazy'
import { chartColorAt } from '@/components/layout/chart-series'
import { ChartPanel, type ChartEmpty, type ChartQueryState } from '@/components/layout/chart-panel'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  bucketRows,
  formatPeriodRange,
  granularityFor,
  PERIOD_NOUNS,
  trendSentence
} from '@/shared/chart-insights'
import { formatIdr, formatNumberId } from '@/shared/format'
import type { SalesInsight } from '../types'

type Metric = 'revenue' | 'units'
type ViewMode = 'bar' | 'area'

const METRICS = {
  revenue: {
    label: 'Rupiah',
    series: 'Omzet',
    unit: 'rupiah',
    color: 'var(--chart-1)',
    format: formatIdr
  },
  units: {
    label: 'Jumlah terjual',
    series: 'Terjual',
    unit: 'porsi',
    color: 'var(--chart-3)',
    format: (value: number) => `${formatNumberId(value)} porsi`
  }
} as const

function buildRevenueView(data: SalesInsight | undefined, metric: Metric) {
  const daily = data?.daily ?? []
  const granularity = granularityFor(daily.length)
  const buckets = bucketRows(daily, granularity, ['revenueIdr', 'units'])
  const today = data?.range.today ?? ''
  const points = buckets.map((bucket) => {
    const running = bucket.date <= today && bucket.end >= today
    const range = formatPeriodRange(bucket.date, bucket.end)
    return {
      key: bucket.date,
      label: bucket.label,
      detail: running ? `${range} (hari ini belum selesai)` : range,
      value: metric === 'revenue' ? bucket.revenueIdr : bucket.units,
      muted: running
    }
  })
  const table = {
    columns: ['Periode', 'Omzet', 'Terjual'],
    rows: buckets.map((bucket) => [
      formatPeriodRange(bucket.date, bucket.end),
      formatIdr(bucket.revenueIdr),
      formatNumberId(bucket.units)
    ])
  }
  const sumRevenue = daily.reduce((sum, day) => sum + day.revenueIdr, 0)
  const sumUnits = daily.reduce((sum, day) => sum + day.units, 0)
  const activeDays = daily.filter((day) => day.revenueIdr > 0 || day.units > 0).length
  const fallbackInsight =
    activeDays > 0
      ? `Total ${daily.length} hari: ${
          metric === 'revenue'
            ? `${formatIdr(sumRevenue)} · ${formatNumberId(sumUnits)} porsi`
            : `${formatNumberId(sumUnits)} porsi · ${formatIdr(sumRevenue)}`
        } · ${activeDays} hari ada transaksi`
      : null
  const comparison = data?.comparison
  const insight =
    (comparison
      ? trendSentence({
          current: metric === 'revenue' ? comparison.currentIdr : comparison.currentUnits,
          previous: metric === 'revenue' ? comparison.previousIdr : comparison.previousUnits,
          includesToday: data.range.to === today
        })
      : null) ?? fallbackInsight
  const isEmpty = daily.every((day) => day.revenueIdr === 0 && day.units === 0)
  return { points, table, insight, isEmpty, granularity }
}

export function OverviewRevenuePanel({
  data,
  state,
  empty,
  accentColor
}: {
  data: SalesInsight | undefined
  state: ChartQueryState
  empty: ChartEmpty
  accentColor?: string
}) {
  const [metric, setMetric] = useState<Metric>('revenue')
  const [viewMode, setViewMode] = useState<ViewMode>('bar')
  const baseView = buildRevenueView(data, metric)
  const view = accentColor
    ? baseView
    : {
        ...baseView,
        points: baseView.points.map((point, index) => ({ ...point, color: chartColorAt(index) }))
      }
  const meta = METRICS[metric]
  const color = accentColor ?? meta.color
  const title =
    view.granularity === 'day' ? 'Omzet harian' : `Omzet per ${PERIOD_NOUNS[view.granularity]}`
  const plotProps = {
    data: view.points,
    unit: meta.unit,
    seriesLabel: meta.series,
    color,
    ariaLabel: `Grafik ${title.toLowerCase()}. ${view.insight ?? ''}`,
    formatValue: meta.format
  }
  return (
    <ChartPanel
      title={title}
      insight={view.insight}
      table={view.table}
      state={state}
      empty={view.isEmpty ? empty : null}
      plot
      transitionKey={`${viewMode}-${metric}`}
      controls={
        <>
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-label="Satuan grafik"
            value={[metric]}
            onValueChange={(values) => {
              const next = values[0] as Metric | undefined
              if (next) setMetric(next)
            }}
          >
            {(Object.keys(METRICS) as Metric[]).map((key) => (
              <ToggleGroupItem key={key} value={key} className="gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-[2px]"
                  style={{ background: accentColor ?? METRICS[key].color }}
                />
                <span>{METRICS[key].label}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-label="Bentuk grafik omzet"
            value={[viewMode]}
            onValueChange={(values) => {
              const next = values[0] as ViewMode | undefined
              if (next) setViewMode(next)
            }}
          >
            <ToggleGroupItem value="bar" aria-label="Tampilan batang">
              <ChartBarIcon aria-hidden="true" weight="duotone" />
            </ToggleGroupItem>
            <ToggleGroupItem value="area" aria-label="Tampilan area">
              <ChartLineIcon aria-hidden="true" weight="duotone" />
            </ToggleGroupItem>
          </ToggleGroup>
        </>
      }
    >
      {viewMode === 'area' ? <AreaPlot {...plotProps} /> : <ColumnPlot {...plotProps} />}
    </ChartPanel>
  )
}
