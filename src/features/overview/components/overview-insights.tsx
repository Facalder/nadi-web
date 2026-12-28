'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ChartFilterBar, type FilterChip } from '@/components/layout/chart-filter-bar'
import type { ChartEmpty, ChartQueryState } from '@/components/layout/chart-panel'
import { chartColorAt } from '@/components/layout/chart-series'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Button, buttonVariants } from '@/components/ui/button'
import { localDateToDateKey } from '@/shared/calendar-dates'
import { INSIGHT_MAX_DAYS, INSIGHT_PRESET_DAYS } from '@/shared/insight-filters'
import type { InsightFilterState } from '../hooks/use-insight-filters'
import type { useOverviewData } from '../hooks/use-overview'
import { OverviewHoursPanel, OverviewMenuPanel } from './overview-breakdown-panels'
import { OverviewCategoryFilter } from './overview-category-filter'
import { OverviewRevenuePanel } from './overview-revenue-panel'

const PRESETS = INSIGHT_PRESET_DAYS.map((days) => ({ value: String(days), label: `${days} hari` }))

type InsightsQuery = ReturnType<typeof useOverviewData>['insights']

function buildChips(
  filters: InsightFilterState,
  menuName: string | undefined,
  categoryColor: string | undefined,
  menuColor: string | undefined
): FilterChip[] {
  const { category, productId } = filters.query
  const chips: FilterChip[] = []
  if (category) {
    chips.push({
      key: 'category',
      label: category,
      color: categoryColor,
      onRemove: () => filters.setCategory(null)
    })
  }
  if (productId) {
    chips.push({
      key: 'menu',
      label: menuName ?? 'Menu terpilih',
      color: menuColor,
      onRemove: () => filters.setMenu(null)
    })
  }
  return chips
}

function useEmptyState(filtered: boolean, hasAnySales: boolean, clear: () => void): ChartEmpty {
  const routes = useDashboardRoutes()
  if (filtered) {
    return {
      title: 'Tidak ada penjualan untuk filter ini',
      description: 'Ganti rentang atau hapus filter.',
      action: (
        <Button type="button" variant="outline" onClick={clear}>
          Hapus filter
        </Button>
      )
    }
  }
  if (hasAnySales) {
    return {
      title: 'Tidak ada penjualan pada rentang ini',
      description: 'Pilih rentang yang lebih panjang.'
    }
  }
  return {
    title: 'Belum ada penjualan',
    description: 'Catat transaksi di Kasir atau impor data lama untuk melihat grafik.',
    action: (
      <Link href={routes.IMPORTS} className={buttonVariants({ variant: 'outline' })}>
        Impor data lama
      </Link>
    )
  }
}

export function OverviewInsights({
  insights,
  filters
}: {
  insights: InsightsQuery
  filters: InsightFilterState
}) {
  const [deviceToday] = useState(() => localDateToDateKey(new Date()))
  const data = insights.data
  const { category, productId } = filters.query
  const menuIndex = productId
    ? (data?.topMenus.findIndex((item) => item.productId === productId) ?? -1)
    : -1
  const categoryIndex = category ? (data?.categories.indexOf(category) ?? -1) : -1
  const menuColor = menuIndex >= 0 ? chartColorAt(menuIndex) : undefined
  const categoryColor = categoryIndex >= 0 ? chartColorAt(categoryIndex) : undefined
  const chips = buildChips(filters, data?.selectedMenu?.name, categoryColor, menuColor)
  const filtered = chips.length > 0 || Boolean(filters.custom)
  const empty = useEmptyState(filtered, data?.hasAnySales ?? true, filters.clear)
  const activeFilterColor = menuColor ?? categoryColor
  const state: ChartQueryState = {
    isPending: insights.isPending,
    isError: insights.isError,
    isFetching: insights.isFetching && insights.isPlaceholderData,
    hasData: Boolean(data),
    onRetry: () => void insights.refetch()
  }

  return (
    <section aria-label="Perkembangan penjualan" className="flex flex-col gap-3">
      <h3 className="type-title text-foreground">Perkembangan penjualan</h3>
      <ChartFilterBar
        presets={PRESETS}
        activePreset={filters.preset ? String(filters.preset) : null}
        onPreset={filters.setPreset}
        custom={filters.custom}
        onRange={filters.setRange}
        maxDays={INSIGHT_MAX_DAYS}
        today={data?.range.today ?? deviceToday}
        chips={chips}
        onClearAll={filters.clear}
      >
        <OverviewCategoryFilter
          categories={data?.categories ?? []}
          selected={category ?? null}
          onSelect={filters.setCategory}
        />
      </ChartFilterBar>
      <OverviewRevenuePanel
        data={data}
        state={state}
        empty={empty}
        accentColor={activeFilterColor}
      />
      <div className="@container">
        <div className="grid items-start gap-3 @3xl:grid-cols-2">
          <OverviewMenuPanel
            data={data}
            state={state}
            empty={empty}
            selectedId={productId ?? null}
            onSelect={filters.setMenu}
          />
          <OverviewHoursPanel
            data={data}
            state={state}
            filtered={filtered}
            accentColor={activeFilterColor}
          />
        </div>
      </div>
    </section>
  )
}
