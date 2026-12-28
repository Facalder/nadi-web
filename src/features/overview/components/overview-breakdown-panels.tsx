'use client'

import { useState } from 'react'
import { ChartBarHorizontalIcon, ChartPieSliceIcon } from '@phosphor-icons/react'
import { ColumnPlot, PiePlot } from '@/components/layout/chart-lazy'
import { ChartPanel, type ChartEmpty, type ChartQueryState } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { chartBarClassAt, chartColorAt } from '@/components/layout/chart-series'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  busiestHoursSentence,
  formatHour,
  hourSeries,
  type HourFilter
} from '@/shared/chart-insights'
import { formatIdr, formatIdrCompact, formatNumberId } from '@/shared/format'
import type { SalesInsight } from '../types'

type BreakdownView = 'donut' | 'bar'

const HOUR_FILTERS: ReadonlyArray<{ value: HourFilter; label: string; color: string }> = [
  { value: 'all', label: 'Semua', color: 'var(--chart-2)' },
  { value: 'weekday', label: 'Hari kerja', color: 'var(--chart-1)' },
  { value: 'weekend', label: 'Akhir pekan', color: 'var(--chart-5)' }
]

function marginText(menu: SalesInsight['topMenus'][number]): string {
  if (menu.grossProfitIdr === null || menu.revenueIdr <= 0) return 'harga modal belum diisi'
  return `untung kotor ${Math.round((menu.grossProfitIdr / menu.revenueIdr) * 100)}%`
}

export function OverviewMenuPanel({
  data,
  state,
  empty,
  selectedId,
  onSelect
}: {
  data: SalesInsight | undefined
  state: ChartQueryState
  empty: ChartEmpty
  selectedId: string | null
  onSelect: (productId: string | null) => void
}) {
  const [viewMode, setViewMode] = useState<BreakdownView>('donut')
  const menus = data?.topMenus ?? []
  const totalRevenue = menus.reduce((sum, menu) => sum + menu.revenueIdr, 0)
  const items = menus.map((menu, index) => ({
    id: menu.productId,
    label: menu.name,
    value: menu.revenueIdr,
    valueText: formatIdr(menu.revenueIdr),
    detail: `${formatNumberId(menu.units)} terjual · ${marginText(menu)}`,
    color: chartColorAt(index),
    barClassName: chartBarClassAt(index)
  }))
  const insight =
    menus.length > 1
      ? `${menus[0].name} paling banyak menghasilkan`
      : menus.length === 1
        ? `${menus[0].name}: 100% dari penjualan periode ini`
        : null
  return (
    <ChartPanel
      title="Menu terlaris"
      insight={insight}
      controls={
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-label="Bentuk grafik menu terlaris"
          value={[viewMode]}
          onValueChange={(values) => {
            const next = values[0] as BreakdownView | undefined
            if (next) setViewMode(next)
          }}
        >
          <ToggleGroupItem value="donut" aria-label="Tampilan donat">
            <ChartPieSliceIcon aria-hidden="true" weight="duotone" />
          </ToggleGroupItem>
          <ToggleGroupItem value="bar" aria-label="Tampilan peringkat">
            <ChartBarHorizontalIcon aria-hidden="true" weight="duotone" />
          </ToggleGroupItem>
        </ToggleGroup>
      }
      state={state}
      empty={menus.length === 0 ? empty : null}
      transitionKey={viewMode}
      table={{
        columns: ['Menu', 'Omzet', 'Terjual', 'Untung kotor'],
        rows: menus.map((menu) => [
          menu.name,
          formatIdr(menu.revenueIdr),
          formatNumberId(menu.units),
          menu.grossProfitIdr === null ? 'Belum diisi' : formatIdr(menu.grossProfitIdr)
        ])
      }}
    >
      {viewMode === 'donut' ? (
        <PiePlot
          ariaLabel="Proporsi menu terlaris menurut omzet"
          items={items}
          totalLabel="Total"
          totalValue={
            totalRevenue >= 10_000_000 ? formatIdrCompact(totalRevenue) : formatIdr(totalRevenue)
          }
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ) : (
        <ChartRanked
          ariaLabel="Menu terlaris menurut omzet"
          selectedId={selectedId}
          onSelect={onSelect}
          items={items}
        />
      )}
    </ChartPanel>
  )
}

function padHourRows(rows: ReadonlyArray<{ hour: number; transactions: number }>) {
  if (rows.length === 0 || rows.length >= 6) return rows
  const byHour = new Map(rows.map((row) => [row.hour, row.transactions]))
  const minHour = rows[0].hour
  const maxHour = rows[rows.length - 1].hour
  const span = Math.max(maxHour - minHour + 1, 6)
  const start = Math.max(
    0,
    Math.min(24 - span, minHour - Math.floor((span - (maxHour - minHour + 1)) / 2))
  )
  const end = Math.min(23, start + span - 1)
  return Array.from({ length: end - start + 1 }, (_, index) => {
    const hour = start + index
    return { hour, transactions: byHour.get(hour) ?? 0 }
  })
}

function hoursEmpty(data: SalesInsight | undefined, filtered: boolean): ChartEmpty {
  if (data?.hourly.length) {
    return {
      title: 'Tidak ada transaksi pada hari jenis ini',
      description: 'Pilih Semua untuk melihat jam yang lain.'
    }
  }
  const scope = filtered ? 'untuk filter ini' : 'pada rentang ini'
  return {
    title: data?.hasAnySales ? `Tidak ada transaksi kasir ${scope}` : 'Belum ada transaksi kasir',
    description: 'Jam hanya dihitung dari transaksi Kasir, bukan data impor.'
  }
}

export function OverviewHoursPanel({
  data,
  state,
  filtered,
  accentColor
}: {
  data: SalesInsight | undefined
  state: ChartQueryState
  filtered: boolean
  accentColor?: string
}) {
  const [filter, setFilter] = useState<HourFilter>('all')
  const filterColor = HOUR_FILTERS.find((opt) => opt.value === filter)?.color ?? 'var(--chart-2)'
  const colorful = filter === 'all' && !accentColor
  const barColor = filter === 'all' ? (accentColor ?? filterColor) : filterColor
  const series = hourSeries(data?.hourly ?? [], data?.activeDays ?? [], filter)
  const totalTx = series.hours.reduce((sum, row) => sum + row.transactions, 0)
  const peak = series.hours.reduce(
    (best, row) => (row.transactions > best.transactions ? row : best),
    series.hours[0]
  )
  const insight =
    busiestHoursSentence(series) ??
    (peak && totalTx > 0
      ? `Total ${formatNumberId(totalTx)} transaksi · paling aktif pukul ${formatHour(peak.hour)}`
      : null)
  const padded = padHourRows(series.hours)
  const points = padded.map((row) => ({
    key: String(row.hour),
    label: String(row.hour).padStart(2, '0'),
    detail: `${formatHour(row.hour)} sampai ${formatHour(row.hour + 1)}`,
    value: row.transactions,
    ...(colorful ? { color: chartColorAt(row.hour) } : {})
  }))
  return (
    <ChartPanel
      title="Jam ramai"
      insight={insight}
      state={state}
      plot
      transitionKey={filter}
      empty={points.length === 0 ? hoursEmpty(data, filtered) : null}
      table={{
        columns: ['Jam', 'Transaksi'],
        rows: points.map((point) => [point.detail, formatNumberId(point.value)])
      }}
      controls={
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-label="Jenis hari"
          className="max-sm:w-full"
          value={[filter]}
          onValueChange={(values) => {
            const next = values[0] as HourFilter | undefined
            if (next) setFilter(next)
          }}
        >
          {HOUR_FILTERS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className="gap-1.5 max-sm:flex-1 max-sm:px-1"
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-[2px]"
                style={{
                  background: option.value === 'all' ? (accentColor ?? option.color) : option.color
                }}
              />
              <span>{option.label}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <ColumnPlot
        data={points}
        unit="transaksi"
        seriesLabel="Transaksi"
        color={barColor}
        ariaLabel={`Grafik transaksi per jam. ${insight ?? ''}`}
        formatValue={(value) => `${formatNumberId(value)} transaksi`}
      />
    </ChartPanel>
  )
}
