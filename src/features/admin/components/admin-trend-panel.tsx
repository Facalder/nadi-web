'use client'

import { useState } from 'react'
import { ChartBarIcon, ChartLineIcon } from '@phosphor-icons/react'
import { AreaPlot, ColumnPlot } from '@/components/layout/chart-lazy'
import { ChartPanel, type ChartQueryState } from '@/components/layout/chart-panel'
import { chartColorAt } from '@/components/layout/chart-series'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatDayKey } from '@/shared/chart-insights'
import { formatNumberId } from '@/shared/format'
import { peakTrendDay, sharePercent, sumTrend, type TrendMetric } from '@/shared/monitoring-format'
import type { PlatformTrendDay } from '@/shared/monitoring-schemas'

type ViewMode = 'bar' | 'area'

type MetricDef = {
  label: string
  unit: string
  color: string
  divisor?: number
  empty: string
  insight: (series: readonly PlatformTrendDay[]) => string | null
}

const totalInsight = (metric: TrendMetric, noun: string) => (series: readonly PlatformTrendDay[]) =>
  `Total ${formatNumberId(sumTrend(series, metric))} ${noun} dalam ${series.length} hari`

const METRICS: Record<TrendMetric, MetricDef> = {
  storesSelling: {
    label: 'Berjualan',
    unit: 'toko',
    color: 'var(--chart-1)',
    empty: 'Belum ada toko yang berjualan',
    insight: (series) => {
      const peak = peakTrendDay(series, 'storesSelling')
      return peak
        ? `Terbanyak ${formatNumberId(peak.storesSelling)} toko pada ${formatDayKey(peak.date)}`
        : null
    }
  },
  newStores: {
    label: 'Baru daftar',
    unit: 'toko',
    color: 'var(--chart-3)',
    empty: 'Belum ada toko baru',
    insight: totalInsight('newStores', 'toko baru')
  },
  aiCompleted: {
    label: 'Selesai',
    unit: 'pemeriksaan',
    color: 'var(--chart-6)',
    empty: 'Belum ada pemeriksaan asisten',
    insight: (series) => {
      const completed = sumTrend(series, 'aiCompleted')
      const failed = sumTrend(series, 'aiFailed')
      const total = completed + failed
      return `${formatNumberId(completed)} dari ${formatNumberId(total)} berhasil (${sharePercent(completed, total)}%)`
    }
  },
  aiFailed: {
    label: 'Gagal',
    unit: 'pemeriksaan',
    color: 'var(--destructive)',
    empty: 'Tidak ada pemeriksaan yang gagal',
    insight: totalInsight('aiFailed', 'pemeriksaan gagal')
  },
  tokens: {
    label: 'Token',
    unit: 'ribu token',
    color: 'var(--chart-7)',
    divisor: 1000,
    empty: 'Belum ada pemakaian token',
    insight: totalInsight('tokens', 'token')
  },
  errors: {
    label: 'Kegagalan',
    unit: 'kejadian',
    color: 'var(--destructive)',
    empty: 'Tidak ada kegagalan tercatat',
    insight: (series) => {
      const peak = peakTrendDay(series, 'errors')
      return peak
        ? `Total ${formatNumberId(sumTrend(series, 'errors'))} kejadian, terbanyak ${formatDayKey(peak.date)}`
        : null
    }
  }
}

function MetricToggle({
  metrics,
  value,
  label,
  onChange
}: {
  metrics: readonly TrendMetric[]
  value: TrendMetric
  label: string
  onChange: (next: TrendMetric) => void
}) {
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={label}
      value={[value]}
      onValueChange={(values) => {
        const next = values[0] as TrendMetric | undefined
        if (next) onChange(next)
      }}
    >
      {metrics.map((metric) => (
        <ToggleGroupItem key={metric} value={metric} className="gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-[2px]"
            style={{ background: METRICS[metric].color }}
          />
          <span>{METRICS[metric].label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function AdminTrendPanel({
  title,
  metrics,
  series,
  state,
  colorful = false
}: {
  title: string
  metrics: readonly [TrendMetric, ...TrendMetric[]]
  series: readonly PlatformTrendDay[]
  state: ChartQueryState
  colorful?: boolean
}) {
  const [metric, setMetric] = useState<TrendMetric>(metrics[0])
  const [viewMode, setViewMode] = useState<ViewMode>('bar')
  const def = METRICS[metric]
  const divisor = def.divisor ?? 1
  const isEmpty = state.hasData && sumTrend(series, metric) === 0
  const insight = isEmpty ? null : def.insight(series)
  const format = (value: number) => `${formatNumberId(Math.round(value * 10) / 10)} ${def.unit}`
  const points = series.map((day, index) => {
    const isToday = index === series.length - 1
    return {
      key: day.date,
      label: formatDayKey(day.date),
      detail: isToday ? `${formatDayKey(day.date)}, hari ini` : formatDayKey(day.date),
      value: day[metric] / divisor,
      muted: isToday,
      ...(colorful && viewMode === 'bar' ? { color: chartColorAt(index) } : {})
    }
  })
  const plotProps = {
    data: points,
    unit: def.unit,
    seriesLabel: def.label,
    color: def.color,
    ariaLabel: `Grafik ${title.toLowerCase()} per hari. ${insight ?? ''}`,
    formatValue: format
  }

  return (
    <ChartPanel
      title={title}
      insight={insight}
      state={state}
      plot
      transitionKey={`${viewMode}-${metric}-${series.length}`}
      empty={
        isEmpty ? { title: def.empty, description: `Dalam ${series.length} hari terakhir.` } : null
      }
      table={{
        columns: ['Tanggal', def.label],
        rows: points.map((point) => [point.detail, format(point.value)])
      }}
      controls={
        <>
          {metrics.length > 1 && (
            <MetricToggle
              metrics={metrics}
              value={metric}
              label={`Data ${title.toLowerCase()}`}
              onChange={setMetric}
            />
          )}
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-label={`Bentuk grafik ${title.toLowerCase()}`}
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
