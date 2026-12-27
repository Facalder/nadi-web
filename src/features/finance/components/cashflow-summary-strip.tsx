'use client'

import { DataErrorState, StaleDataNotice } from '@/components/layout/state-views'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { formatIdr } from '@/shared/format'
import { cn } from 'cn'
import type { useCashflowSummaryQuery } from '../hooks/use-finance'

function SummaryCell({
  label,
  value,
  hint,
  tone = 'default',
  loading,
  className
}: {
  label: string
  value: string
  hint: string
  tone?: 'default' | 'positive' | 'negative'
  loading: boolean
  className?: string
}) {
  const valueTone =
    tone === 'positive'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'negative'
        ? 'text-destructive'
        : 'text-foreground'
  return (
    <div className={cn('flex min-w-0 flex-col gap-1 bg-card p-5', className)}>
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      {loading ? (
        <Skeleton className="h-7 w-32 rounded-md" />
      ) : (
        <span className={`type-heading type-numeric whitespace-nowrap ${valueTone}`}>{value}</span>
      )}
      <span className="text-sm text-muted-foreground">{hint}</span>
    </div>
  )
}

export function CashflowSummaryStrip({
  query
}: {
  query: ReturnType<typeof useCashflowSummaryQuery>
}) {
  const data = query.data
  const loading = query.isPending

  const net = data?.netCashflowIdr ?? 0
  const netLabel = `${net > 0 ? '+' : net < 0 ? '-' : ''}${formatIdr(Math.abs(net))}`
  const profit = data?.estimatedProfitIdr ?? 0
  const profitLabel = `${profit > 0 ? '+' : profit < 0 ? '-' : ''}${formatIdr(Math.abs(profit))}`
  const noCostCount = data?.productsWithoutCostCount ?? 0

  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-medium text-muted-foreground">
        Ringkasan arus kas (Penjualan Kasir + Pemasukan Lain − Pengeluaran)
      </span>
      {query.isError && !data ? (
        <DataErrorState onRetry={() => void query.refetch()} />
      ) : (
        <div className="@container flex flex-col gap-3">
          {query.isError ? <StaleDataNotice onRetry={() => void query.refetch()} /> : null}
          <Panel
            variant="muted"
            aria-label="Ringkasan arus kas"
            className="grid grid-cols-1 gap-px bg-border @lg:grid-cols-2 @3xl:grid-cols-3"
          >
            <SummaryCell
              className="@lg:col-span-2"
              label="Estimasi Keuntungan"
              value={profitLabel}
              hint={
                data
                  ? `Penjualan tanpa pajak − modal ${formatIdr(data.cogsIdr)} − biaya non-bahan ${formatIdr(data.nonRawMaterialExpenseIdr)}${data.posTaxIdr > 0 ? ` · pajak ${formatIdr(data.posTaxIdr)} tidak dihitung` : ''}${noCostCount > 0 ? ` · ${noCostCount} menu tanpa harga modal` : ''}`
                  : 'Penjualan tanpa pajak dikurangi modal dan biaya operasional'
              }
              tone={profit > 0 ? 'positive' : profit < 0 ? 'negative' : 'default'}
              loading={loading}
            />
            <SummaryCell
              label="Arus Kas Bersih"
              value={netLabel}
              hint={
                data
                  ? `Masuk ${formatIdr(data.totalInflowIdr)} − Keluar ${formatIdr(data.totalOutflowIdr)}`
                  : 'Selisih seluruh uang masuk dan keluar'
              }
              tone={net > 0 ? 'positive' : net < 0 ? 'negative' : 'default'}
              loading={loading}
            />
            <SummaryCell
              label="Penjualan Kasir"
              value={formatIdr(data?.posSalesTotalIdr ?? 0)}
              hint={
                data
                  ? `Tunai ${formatIdr(data.posSalesCashIdr)} · Non-tunai ${formatIdr(data.posSalesNonCashIdr)}`
                  : 'Otomatis dari transaksi kasir'
              }
              loading={loading}
            />
            <SummaryCell
              label="Pemasukan Lain"
              value={formatIdr(data?.otherIncomeIdr ?? 0)}
              hint="Di luar transaksi penjualan kasir"
              loading={loading}
            />
            <SummaryCell
              label="Total Pengeluaran"
              value={formatIdr(data?.expenseIdr ?? 0)}
              hint={
                data && data.poExpenseIdr > 0
                  ? `Termasuk belanja stok ${formatIdr(data.poExpenseIdr)}`
                  : 'Belanja stok, operasional, dan gaji'
              }
              loading={loading}
            />
          </Panel>
        </div>
      )}
    </div>
  )
}
