'use client'

import { useState } from 'react'
import { ChartFilterBar, type FilterChip } from '@/components/layout/chart-filter-bar'
import type { ChartEmpty, ChartQueryState } from '@/components/layout/chart-panel'
import { chartColorAt } from '@/components/layout/chart-series'
import { Button } from '@/components/ui/button'
import { localDateToDateKey } from '@/shared/calendar-dates'
import type { CashflowSummaryPeriod } from '@/shared/enums'
import { CASHFLOW_CATEGORY_LABELS, PAYMENT_METHOD_LABELS } from '@/shared/format'
import { CASHFLOW_MAX_DAYS } from '@/shared/insight-filters'
import { useCashflowFilters, type CashflowFilterState } from '../hooks/use-cashflow-filters'
import { useCashflowBreakdownQuery, useCashflowSummaryQuery } from '../hooks/use-finance'
import {
  CashflowCategoryPanel,
  CashflowFlowPanel,
  CashflowPaymentPanel
} from './cashflow-chart-panels'
import { CashflowSummaryStrip } from './cashflow-summary-strip'

const PERIOD_OPTIONS: ReadonlyArray<{ value: CashflowSummaryPeriod; label: string }> = [
  { value: 'today', label: 'Hari Ini' },
  { value: '7d', label: '7 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: 'all', label: 'Semua' }
]

function buildChips(filters: CashflowFilterState, color: string | undefined): FilterChip[] {
  const { category, paymentMethod } = filters.query
  if (category) {
    const label = CASHFLOW_CATEGORY_LABELS[category]
    return [{ key: 'category', label, color, onRemove: () => filters.setCategory(null) }]
  }
  if (paymentMethod) {
    const label = PAYMENT_METHOD_LABELS[paymentMethod]
    return [{ key: 'payment', label, color, onRemove: () => filters.setPaymentMethod(null) }]
  }
  return []
}

function emptyState(filtered: boolean, clear: () => void): ChartEmpty {
  if (filtered) {
    return {
      title: 'Tidak ada catatan untuk filter ini',
      description: 'Ganti rentang atau hapus filter.',
      action: (
        <Button type="button" variant="outline" onClick={clear}>
          Hapus filter
        </Button>
      )
    }
  }
  return {
    title: 'Belum ada catatan pada rentang ini',
    description: 'Pilih rentang lain, atau catat uang masuk dan keluar.'
  }
}

export function CashflowInsights() {
  const [deviceToday] = useState(() => localDateToDateKey(new Date()))
  const filters = useCashflowFilters()
  const summary = useCashflowSummaryQuery(filters.range)
  const breakdown = useCashflowBreakdownQuery(filters.query)
  const data = breakdown.data
  const categoryIndex = filters.query.category
    ? (data?.expenseByCategory.findIndex((row) => row.category === filters.query.category) ?? -1)
    : -1
  const paymentIndex = filters.query.paymentMethod
    ? (data?.salesByPaymentMethod.findIndex(
        (row) => row.paymentMethod === filters.query.paymentMethod
      ) ?? -1)
    : -1
  const activeColor =
    categoryIndex >= 0
      ? chartColorAt(categoryIndex)
      : paymentIndex >= 0
        ? chartColorAt(paymentIndex + 2)
        : undefined
  const chips = buildChips(filters, activeColor)
  const empty = emptyState(chips.length > 0 || Boolean(filters.custom), filters.clear)
  const state: ChartQueryState = {
    isPending: breakdown.isPending,
    isError: breakdown.isError,
    isFetching: breakdown.isFetching && breakdown.isPlaceholderData,
    hasData: Boolean(data),
    onRetry: () => void breakdown.refetch()
  }
  const selectable = filters.period !== 'today'
  const panel = { data, state, empty, params: filters.query }

  return (
    <section aria-label="Ringkasan dan grafik uang" className="flex flex-col gap-3">
      <ChartFilterBar
        presets={PERIOD_OPTIONS}
        activePreset={filters.period}
        onPreset={filters.setPeriod}
        custom={filters.custom}
        onRange={filters.setRange}
        maxDays={CASHFLOW_MAX_DAYS}
        today={data?.range.today ?? deviceToday}
        chips={chips}
        onClearAll={filters.clear}
      />
      <CashflowSummaryStrip query={summary} />
      {selectable ? <CashflowFlowPanel {...panel} accentColor={activeColor} /> : null}
      <div className="@container">
        <div className="grid items-start gap-3 @3xl:grid-cols-2">
          <CashflowCategoryPanel
            {...panel}
            onSelect={selectable ? filters.setCategory : undefined}
          />
          <CashflowPaymentPanel
            {...panel}
            onSelect={selectable ? filters.setPaymentMethod : undefined}
          />
        </div>
      </div>
    </section>
  )
}
