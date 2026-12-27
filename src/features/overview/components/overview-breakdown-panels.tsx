'use client'

import { useState } from 'react'
import { ColumnPlot } from '@/components/layout/chart-lazy'
import { ChartPanel, type ChartEmpty, type ChartQueryState } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  busiestHoursSentence,
  formatHour,
  hourSeries,
  type HourFilter
} from '@/shared/chart-insights'
import { formatIdr, formatNumberId } from '@/shared/format'
import type { SalesInsight } from '../types'

const HOUR_FILTERS: ReadonlyArray<{ value: HourFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'weekday', label: 'Hari kerja' },
  { value: 'weekend', label: 'Akhir pekan' }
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
  const menus = data?.topMenus ?? []
  return (
    <ChartPanel
      title="Menu terlaris"
      insight={menus.length > 1 ? `${menus[0].name} paling banyak menghasilkan` : null}
      controls={
        <p className="text-sm text-muted-foreground">Ketuk menu untuk menyaring grafik lain</p>
      }
      state={state}
      empty={menus.length === 0 ? empty : null}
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
      <ChartRanked
        ariaLabel="Menu terlaris menurut omzet"
        selectedId={selectedId}
        onSelect={onSelect}
        items={menus.map((menu) => ({
          id: menu.productId,
          label: menu.name,
          value: menu.revenueIdr,
          valueText: formatIdr(menu.revenueIdr),
          detail: `${formatNumberId(menu.units)} terjual, ${marginText(menu)}`
        }))}
      />
    </ChartPanel>
  )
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
  filtered
}: {
  data: SalesInsight | undefined
  state: ChartQueryState
  filtered: boolean
}) {
  const [filter, setFilter] = useState<HourFilter>('all')
  const series = hourSeries(data?.hourly ?? [], data?.activeDays ?? [], filter)
  const insight = busiestHoursSentence(series)
  const points = series.hours.map((row) => ({
    key: String(row.hour),
    label: String(row.hour),
    detail: `${formatHour(row.hour)} sampai ${formatHour(row.hour + 1)}`,
    value: row.transactions
  }))
  return (
    <ChartPanel
      title="Jam ramai"
      insight={insight}
      state={state}
      plot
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
              className="max-sm:flex-1 max-sm:px-1"
            >
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <ColumnPlot
        data={points}
        unit="transaksi"
        seriesLabel="Transaksi"
        ariaLabel={`Grafik transaksi per jam. ${insight ?? ''}`}
        formatValue={(value) => `${formatNumberId(value)} transaksi`}
      />
    </ChartPanel>
  )
}
