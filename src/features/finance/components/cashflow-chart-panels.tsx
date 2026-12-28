'use client'

import { useState } from 'react'
import { ChartBarHorizontalIcon, ChartPieSliceIcon } from '@phosphor-icons/react'
import type { ChartEmpty, ChartQueryState } from '@/components/layout/chart-panel'
import { ChartPanel } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { ChartSeriesToggle, useVisibleSeries } from '@/components/layout/chart-series-toggle'
import { chartBarClassAt, chartColorAt, FLOW_SERIES } from '@/components/layout/chart-series'
import { FlowPlot, PiePlot } from '@/components/layout/chart-lazy'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  bucketRows,
  flowSentence,
  formatPeriodRange,
  granularityFor,
  PERIOD_NOUNS,
  shareSentence
} from '@/shared/chart-insights'
import {
  CASHFLOW_CATEGORY_LABELS,
  formatIdr,
  formatIdrCompact,
  PAYMENT_METHOD_LABELS
} from '@/shared/format'
import type { CashflowBreakdown, CashflowBreakdownParams } from '../types'

type BreakdownView = 'donut' | 'bar'

function compactTotal(amount: number): string {
  return amount >= 10_000_000 ? formatIdrCompact(amount) : formatIdr(amount)
}

function BreakdownToggle({
  value,
  ariaLabel,
  onChange
}: {
  value: BreakdownView
  ariaLabel: string
  onChange: (next: BreakdownView) => void
}) {
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={ariaLabel}
      value={[value]}
      onValueChange={(values) => {
        const next = values[0] as BreakdownView | undefined
        if (next) onChange(next)
      }}
    >
      <ToggleGroupItem value="donut" aria-label="Tampilan donat">
        <ChartPieSliceIcon aria-hidden="true" weight="duotone" />
      </ToggleGroupItem>
      <ToggleGroupItem value="bar" aria-label="Tampilan peringkat">
        <ChartBarHorizontalIcon aria-hidden="true" weight="duotone" />
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

type PanelProps = {
  data: CashflowBreakdown | undefined
  state: ChartQueryState
  empty: ChartEmpty
  params: CashflowBreakdownParams
  onSelect?: (value: string | null) => void
}

function buildFlowView(data: CashflowBreakdown | undefined) {
  const flow = data?.flow ?? []
  const granularity = data?.granularity === 'month' ? 'month' : granularityFor(flow.length)
  const buckets = bucketRows(flow, granularity, ['inflowIdr', 'outflowIdr'])
  const points = buckets.map((bucket) => ({
    key: bucket.date,
    label: bucket.label,
    detail: granularity === 'month' ? bucket.label : formatPeriodRange(bucket.date, bucket.end),
    inflowIdr: bucket.inflowIdr,
    outflowIdr: bucket.outflowIdr
  }))
  return { granularity, points }
}

function filterLabel(params: CashflowBreakdownParams): string | null {
  if (params.category) return CASHFLOW_CATEGORY_LABELS[params.category]
  return params.paymentMethod ? PAYMENT_METHOD_LABELS[params.paymentMethod] : null
}

export function CashflowFlowPanel({
  data,
  state,
  empty,
  params,
  accentColor
}: Omit<PanelProps, 'onSelect'> & { accentColor?: string }) {
  const [chosen, setChosen] = useVisibleSeries(FLOW_SERIES)
  const view = buildFlowView(data)
  const label = filterLabel(params)
  const only = params.category ? 'outflow' : params.paymentMethod ? 'inflow' : null
  const seriesColor = only
    ? (accentColor ?? (only === 'inflow' ? FLOW_SERIES[0].color : FLOW_SERIES[1].color))
    : undefined
  const totalInflow = view.points.reduce((sum, point) => sum + point.inflowIdr, 0)
  const totalOutflow = view.points.reduce((sum, point) => sum + point.outflowIdr, 0)
  const total = only === 'inflow' ? totalInflow : totalOutflow
  const insight = !data
    ? null
    : label
      ? `${label}: ${formatIdr(total)} pada rentang ini`
      : (flowSentence(view.points, view.granularity) ??
        (totalInflow > 0 || totalOutflow > 0
          ? `Total masuk ${formatIdr(totalInflow)} · keluar ${formatIdr(totalOutflow)}`
          : null))
  const months = params.period === 'all' && !params.from ? ', 12 bulan terakhir' : ''
  const title = data
    ? `Uang masuk dan keluar per ${PERIOD_NOUNS[view.granularity]}${months}`
    : 'Uang masuk dan keluar'
  const isEmpty = view.points.every((point) => point.inflowIdr === 0 && point.outflowIdr === 0)
  return (
    <ChartPanel
      title={title}
      insight={insight}
      state={state}
      empty={isEmpty ? empty : null}
      plot
      transitionKey={only ?? 'both'}
      controls={
        only && label ? (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ background: seriesColor }}
            />
            <span>{label}</span>
          </span>
        ) : (
          <ChartSeriesToggle
            label="Seri grafik"
            series={FLOW_SERIES}
            visible={chosen}
            onChange={setChosen}
          />
        )
      }
      table={{
        columns: ['Periode', 'Uang masuk', 'Uang keluar'],
        rows: view.points.map((point) => [
          point.detail,
          formatIdr(point.inflowIdr),
          formatIdr(point.outflowIdr)
        ])
      }}
    >
      <FlowPlot
        data={view.points}
        visible={only ? [only] : chosen}
        colorOverride={seriesColor}
        ariaLabel={`Grafik ${title.toLowerCase()}. ${insight ?? ''}`}
      />
    </ChartPanel>
  )
}

export function CashflowCategoryPanel({ data, state, empty, params, onSelect }: PanelProps) {
  const [viewMode, setViewMode] = useState<BreakdownView>('donut')
  const rows = data?.expenseByCategory ?? []
  const total = rows.reduce((sum, row) => sum + row.amountIdr, 0)
  const items = rows.map((row, index) => ({
    id: row.category,
    label: CASHFLOW_CATEGORY_LABELS[row.category],
    value: row.amountIdr,
    valueText: formatIdr(row.amountIdr),
    detail: `${total > 0 ? Math.round((row.amountIdr / total) * 100) : 0}% dari pengeluaran`,
    color: chartColorAt(index),
    barClassName: chartBarClassAt(index)
  }))
  const insight =
    shareSentence(items, 'dari pengeluaran') ??
    (items.length === 1 ? `${items[0].label}: 100% dari pengeluaran` : null)
  return (
    <ChartPanel
      title="Pengeluaran per kategori"
      insight={insight}
      state={state}
      empty={rows.length === 0 ? empty : null}
      transitionKey={viewMode}
      controls={
        <BreakdownToggle
          value={viewMode}
          ariaLabel="Bentuk grafik pengeluaran"
          onChange={setViewMode}
        />
      }
      table={{
        columns: ['Kategori', 'Jumlah'],
        rows: items.map((item) => [item.label, item.valueText])
      }}
    >
      {viewMode === 'donut' ? (
        <PiePlot
          ariaLabel="Proporsi pengeluaran menurut kategori"
          items={items}
          totalLabel="Total"
          totalValue={compactTotal(total)}
          selectedId={params.category}
          onSelect={onSelect}
        />
      ) : (
        <ChartRanked
          ariaLabel="Pengeluaran menurut kategori"
          items={items}
          selectedId={params.category}
          onSelect={onSelect}
        />
      )}
    </ChartPanel>
  )
}

export function CashflowPaymentPanel({ data, state, empty, params, onSelect }: PanelProps) {
  const [viewMode, setViewMode] = useState<BreakdownView>('donut')
  const rows = data?.salesByPaymentMethod ?? []
  const total = rows.reduce((sum, row) => sum + row.amountIdr, 0)
  const items = rows.map((row, index) => ({
    id: row.paymentMethod,
    label: PAYMENT_METHOD_LABELS[row.paymentMethod],
    value: row.amountIdr,
    valueText: formatIdr(row.amountIdr),
    detail: `${total > 0 ? Math.round((row.amountIdr / total) * 100) : 0}%, ${row.transactions} transaksi`,
    color: chartColorAt(index + 2),
    barClassName: chartBarClassAt(index + 2)
  }))
  const insight =
    shareSentence(items, 'dari penjualan kasir') ??
    (items.length === 1
      ? `${items[0].label}: 100% dari penjualan kasir (${rows[0].transactions} transaksi)`
      : null)
  return (
    <ChartPanel
      title="Cara bayar"
      insight={insight}
      state={state}
      empty={rows.length === 0 ? empty : null}
      transitionKey={viewMode}
      controls={
        <BreakdownToggle
          value={viewMode}
          ariaLabel="Bentuk grafik cara bayar"
          onChange={setViewMode}
        />
      }
      table={{
        columns: ['Cara bayar', 'Jumlah', 'Transaksi'],
        rows: rows.map((row) => [
          PAYMENT_METHOD_LABELS[row.paymentMethod],
          formatIdr(row.amountIdr),
          String(row.transactions)
        ])
      }}
    >
      {viewMode === 'donut' ? (
        <PiePlot
          ariaLabel="Proporsi penjualan menurut cara bayar"
          items={items}
          totalLabel="Total"
          totalValue={compactTotal(total)}
          selectedId={params.paymentMethod}
          onSelect={onSelect}
        />
      ) : (
        <ChartRanked
          ariaLabel="Penjualan menurut cara bayar"
          items={items}
          selectedId={params.paymentMethod}
          onSelect={onSelect}
        />
      )}
    </ChartPanel>
  )
}
