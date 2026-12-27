'use client'

import { useState } from 'react'
import { ColumnPlot } from '@/components/layout/chart-lazy'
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

const METRICS = {
  revenue: { label: 'Rupiah', series: 'Omzet', unit: 'rupiah', format: formatIdr },
  units: {
    label: 'Jumlah terjual',
    series: 'Terjual',
    unit: 'porsi',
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
  const comparison = data?.comparison
  const insight = comparison
    ? trendSentence({
        current: metric === 'revenue' ? comparison.currentIdr : comparison.currentUnits,
        previous: metric === 'revenue' ? comparison.previousIdr : comparison.previousUnits,
        includesToday: data.range.to === today
      })
    : null
  const isEmpty = daily.every((day) => day.revenueIdr === 0 && day.units === 0)
  return { points, table, insight, isEmpty, granularity }
}

export function OverviewRevenuePanel({
  data,
  state,
  empty
}: {
  data: SalesInsight | undefined
  state: ChartQueryState
  empty: ChartEmpty
}) {
  const [metric, setMetric] = useState<Metric>('revenue')
  const view = buildRevenueView(data, metric)
  const meta = METRICS[metric]
  const title =
    view.granularity === 'day' ? 'Omzet harian' : `Omzet per ${PERIOD_NOUNS[view.granularity]}`
  return (
    <ChartPanel
      title={title}
      insight={view.insight}
      table={view.table}
      state={state}
      empty={view.isEmpty ? empty : null}
      plot
      controls={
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
            <ToggleGroupItem key={key} value={key}>
              {METRICS[key].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <ColumnPlot
        data={view.points}
        unit={meta.unit}
        seriesLabel={meta.series}
        ariaLabel={`Grafik ${title.toLowerCase()}. ${view.insight ?? ''}`}
        formatValue={meta.format}
      />
    </ChartPanel>
  )
}
