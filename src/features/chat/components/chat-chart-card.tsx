'use client'

import { ChartBarIcon } from '@phosphor-icons/react'
import { FlowPlot, ColumnPlot, PiePlot } from '@/components/layout/chart-lazy'
import { chartColorAt } from '@/components/layout/chart-series'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  bucketRows,
  formatDayKey,
  formatHour,
  formatPeriodRange,
  granularityFor,
  hourSeries
} from '@/shared/chart-insights'
import {
  CASHFLOW_CATEGORY_LABELS,
  formatIdr,
  formatIdrCompact,
  formatNumberId,
  PAYMENT_METHOD_LABELS
} from '@/shared/format'
import { detectChatChartDays } from '../lib/chat-chart-intent'
import { useChatCashflowChartQuery, useChatSalesChartQuery } from '../hooks/use-chat'
import type { ChatCashflowData, ChatChartKind, ChatSalesData } from '../types'

const TITLES: Record<ChatChartKind, string> = {
  sales: 'Omzet harian',
  menus: 'Menu terlaris',
  hours: 'Jam ramai',
  expense: 'Pengeluaran per kategori',
  payment: 'Cara bayar pelanggan',
  flow: 'Uang masuk dan keluar'
}

type Slice = { id: string; label: string; value: number }

function toPie(rows: Slice[], offset: number) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  return rows.map((row, index) => ({
    id: row.id,
    label: row.label,
    value: row.value,
    valueText: formatIdr(row.value),
    detail: `${total > 0 ? Math.round((row.value / total) * 100) : 0}% dari total`,
    color: chartColorAt(index + offset)
  }))
}

function PieBody({
  rows,
  ariaLabel,
  offset = 0
}: {
  rows: Slice[]
  ariaLabel: string
  offset?: number
}) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  return (
    <PiePlot
      ariaLabel={ariaLabel}
      items={toPie(rows, offset)}
      totalLabel="Total"
      totalValue={total >= 10_000_000 ? formatIdrCompact(total) : formatIdr(total)}
    />
  )
}

function SalesBody({ data, kind }: { data: ChatSalesData; kind: ChatChartKind }) {
  if (kind === 'menus') {
    const rows = data.topMenus.map((menu) => ({
      id: menu.productId,
      label: menu.name,
      value: menu.revenueIdr
    }))
    if (rows.length === 0) return <EmptyNote />
    return <PieBody rows={rows} ariaLabel="Proporsi menu terlaris menurut omzet" />
  }
  if (kind === 'hours') {
    const series = hourSeries(data.hourly, data.activeDays, 'all')
    if (series.hours.length === 0) return <EmptyNote />
    const points = series.hours.map((row) => ({
      key: String(row.hour),
      label: String(row.hour).padStart(2, '0'),
      detail: `${formatHour(row.hour)} sampai ${formatHour(row.hour + 1)}`,
      value: row.transactions,
      color: chartColorAt(row.hour)
    }))
    return (
      <div className="h-52">
        <ColumnPlot
          data={points}
          unit="transaksi"
          seriesLabel="Transaksi"
          ariaLabel="Grafik transaksi per jam"
          formatValue={(value) => `${formatNumberId(value)} transaksi`}
        />
      </div>
    )
  }
  const buckets = bucketRows(data.daily, granularityFor(data.daily.length), ['revenueIdr'])
  if (buckets.every((bucket) => bucket.revenueIdr === 0)) return <EmptyNote />
  const points = buckets.map((bucket, index) => ({
    key: bucket.date,
    label: bucket.label,
    detail: formatPeriodRange(bucket.date, bucket.end),
    value: bucket.revenueIdr,
    color: chartColorAt(index)
  }))
  return (
    <div className="h-52">
      <ColumnPlot
        data={points}
        unit="rupiah"
        seriesLabel="Omzet"
        ariaLabel="Grafik omzet harian"
        formatValue={formatIdr}
      />
    </div>
  )
}

function CashflowBody({ data, kind }: { data: ChatCashflowData; kind: ChatChartKind }) {
  if (kind === 'expense') {
    const rows = data.expenseByCategory.map((row) => ({
      id: row.category,
      label:
        CASHFLOW_CATEGORY_LABELS[row.category as keyof typeof CASHFLOW_CATEGORY_LABELS] ??
        row.category,
      value: row.amountIdr
    }))
    if (rows.length === 0) return <EmptyNote />
    return <PieBody rows={rows} ariaLabel="Proporsi pengeluaran menurut kategori" />
  }
  if (kind === 'payment') {
    const rows = data.salesByPaymentMethod.map((row) => ({
      id: row.paymentMethod,
      label:
        PAYMENT_METHOD_LABELS[row.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] ??
        row.paymentMethod,
      value: row.amountIdr
    }))
    if (rows.length === 0) return <EmptyNote />
    return <PieBody rows={rows} ariaLabel="Proporsi penjualan menurut cara bayar" offset={2} />
  }
  const points = data.flow.map((row) => ({
    key: row.date,
    label: formatDayKey(row.date),
    detail: formatDayKey(row.date),
    inflowIdr: row.inflowIdr,
    outflowIdr: row.outflowIdr
  }))
  if (points.every((row) => row.inflowIdr === 0 && row.outflowIdr === 0)) return <EmptyNote />
  return (
    <div className="h-52">
      <FlowPlot
        data={points}
        visible={['inflow', 'outflow']}
        ariaLabel="Grafik uang masuk dan keluar"
      />
    </div>
  )
}

function EmptyNote() {
  return (
    <p className="text-sm text-muted-foreground">
      Belum ada data untuk grafik ini pada rentang waktu tersebut.
    </p>
  )
}

export function ChatChartCard({
  kind,
  prompt,
  canSales,
  canCashflow
}: {
  kind: ChatChartKind
  prompt: string
  canSales: boolean
  canCashflow: boolean
}) {
  const isCashflow = kind === 'expense' || kind === 'payment' || kind === 'flow'
  const days = detectChatChartDays(prompt)
  const period = days <= 7 ? '7d' : '30d'
  const sales = useChatSalesChartQuery(days, !isCashflow && canSales)
  const cashflow = useChatCashflowChartQuery(period, isCashflow && canCashflow)
  if (isCashflow ? !canCashflow : !canSales) return null
  const query = isCashflow ? cashflow : sales
  const rangeLabel = isCashflow
    ? period === '7d'
      ? '7 hari terakhir'
      : '30 hari terakhir'
    : `${days} hari terakhir`
  return (
    <Card role="group" aria-label={`Grafik ${TITLES[kind]}`} className="chat-surface-enter gap-3">
      <CardHeader className="flex flex-row items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-icon-primary"
        >
          <ChartBarIcon weight="duotone" className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <CardTitle className="text-sm leading-snug">{TITLES[kind]}</CardTitle>
          <CardDescription>{rangeLabel}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <Skeleton className="h-52 rounded-xl" />
        ) : query.isError || !query.data ? (
          <p className="text-sm text-muted-foreground">
            Grafik belum bisa dimuat. Coba lagi nanti.
          </p>
        ) : isCashflow ? (
          <CashflowBody data={query.data as ChatCashflowData} kind={kind} />
        ) : (
          <SalesBody data={query.data as ChatSalesData} kind={kind} />
        )}
      </CardContent>
    </Card>
  )
}
