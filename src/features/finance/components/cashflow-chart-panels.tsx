'use client'

import type { ChartEmpty, ChartQueryState } from '@/components/layout/chart-panel'
import { ChartPanel } from '@/components/layout/chart-panel'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { ChartSeriesToggle, useVisibleSeries } from '@/components/layout/chart-series-toggle'
import { FLOW_SERIES } from '@/components/layout/chart-series'
import { FlowPlot } from '@/components/layout/chart-lazy'
import {
  bucketRows,
  flowSentence,
  formatPeriodRange,
  granularityFor,
  PERIOD_NOUNS,
  shareSentence
} from '@/shared/chart-insights'
import { CASHFLOW_CATEGORY_LABELS, formatIdr, PAYMENT_METHOD_LABELS } from '@/shared/format'
import type { CashflowBreakdown, CashflowBreakdownParams } from '../types'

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

export function CashflowFlowPanel({ data, state, empty, params }: Omit<PanelProps, 'onSelect'>) {
  const [chosen, setChosen] = useVisibleSeries(FLOW_SERIES)
  const view = buildFlowView(data)
  const label = filterLabel(params)
  const only = params.category ? 'outflow' : params.paymentMethod ? 'inflow' : null
  const total = view.points.reduce(
    (sum, point) => sum + (only === 'inflow' ? point.inflowIdr : point.outflowIdr),
    0
  )
  const insight = !data
    ? null
    : label
      ? `${label}: ${formatIdr(total)} pada rentang ini`
      : flowSentence(view.points, view.granularity)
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
      controls={
        only ? null : (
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
        ariaLabel={`Grafik ${title.toLowerCase()}. ${insight ?? ''}`}
      />
    </ChartPanel>
  )
}

export function CashflowCategoryPanel({ data, state, empty, params, onSelect }: PanelProps) {
  const rows = data?.expenseByCategory ?? []
  const total = rows.reduce((sum, row) => sum + row.amountIdr, 0)
  const items = rows.map((row) => ({
    id: row.category,
    label: CASHFLOW_CATEGORY_LABELS[row.category],
    value: row.amountIdr,
    valueText: formatIdr(row.amountIdr),
    detail: `${total > 0 ? Math.round((row.amountIdr / total) * 100) : 0}% dari pengeluaran`
  }))
  return (
    <ChartPanel
      title="Pengeluaran per kategori"
      insight={shareSentence(items, 'dari pengeluaran')}
      state={state}
      empty={rows.length === 0 ? empty : null}
      controls={
        onSelect ? (
          <p className="text-sm text-muted-foreground">Ketuk untuk menyaring grafik</p>
        ) : null
      }
      table={{
        columns: ['Kategori', 'Jumlah'],
        rows: items.map((item) => [item.label, item.valueText])
      }}
    >
      <ChartRanked
        ariaLabel="Pengeluaran menurut kategori"
        items={items}
        selectedId={params.category}
        onSelect={onSelect}
      />
    </ChartPanel>
  )
}

export function CashflowPaymentPanel({ data, state, empty, params, onSelect }: PanelProps) {
  const rows = data?.salesByPaymentMethod ?? []
  const total = rows.reduce((sum, row) => sum + row.amountIdr, 0)
  const items = rows.map((row) => ({
    id: row.paymentMethod,
    label: PAYMENT_METHOD_LABELS[row.paymentMethod],
    value: row.amountIdr,
    valueText: formatIdr(row.amountIdr),
    detail: `${total > 0 ? Math.round((row.amountIdr / total) * 100) : 0}%, ${row.transactions} transaksi`
  }))
  return (
    <ChartPanel
      title="Cara bayar"
      insight={shareSentence(items, 'dari penjualan kasir')}
      state={state}
      empty={rows.length === 0 ? empty : null}
      controls={
        onSelect ? (
          <p className="text-sm text-muted-foreground">Ketuk untuk menyaring grafik</p>
        ) : null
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
      <ChartRanked
        ariaLabel="Penjualan menurut cara bayar"
        items={items}
        selectedId={params.paymentMethod}
        onSelect={onSelect}
      />
    </ChartPanel>
  )
}
