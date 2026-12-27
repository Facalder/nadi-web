'use client'

import Link from 'next/link'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { formatIdr, formatNumberId } from '@/shared/format'
import type { useOverviewData } from '../hooks/use-overview'

type TodayQuery = ReturnType<typeof useOverviewData>['today']
type InsightsQuery = ReturnType<typeof useOverviewData>['insights']

const CELL_CLASS =
  'flex min-w-0 flex-col gap-1 bg-card p-4 sm:p-5 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

function MetricCell({
  href,
  label,
  loading,
  error,
  value,
  subtext,
  onRetry
}: {
  href: string
  label: string
  loading: boolean
  error: boolean
  value: string
  subtext: string
  onRetry?: () => void
}) {
  return (
    <Link href={href} className={CELL_CLASS}>
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      {loading ? (
        <Skeleton className="h-7 w-24" />
      ) : error ? (
        <span className="flex items-center gap-2 text-sm font-medium text-destructive">
          <span>Belum termuat</span>
          {onRetry && (
            <Button
              type="button"
              variant="ghost"
              onClick={(e) => {
                e.preventDefault()
                onRetry()
              }}
              className="h-9 px-2 text-xs"
            >
              Coba lagi
            </Button>
          )}
        </span>
      ) : (
        <span className="type-heading type-numeric text-foreground">{value}</span>
      )}
      <span className="text-sm text-muted-foreground">{subtext}</span>
    </Link>
  )
}

type MetricBandProps = {
  today: TodayQuery
  insights: InsightsQuery
  lowStockCount: number
  canForecast: boolean
  canProducts: boolean
  canAi: boolean
  productsLoading: boolean
  productsError: boolean
  onRetryProducts: () => void
}

function buildMetricSpecs(p: MetricBandProps, routes: ReturnType<typeof useDashboardRoutes>) {
  const s = p.today.isError ? undefined : p.today.data
  const rev = s?.revenueIdr ?? 0
  const tx = s?.transactionCount ?? 0
  const pending = s?.pendingApprovalCount ?? 0
  const stockLoading = p.today.isPending && p.productsLoading
  const stockError = p.today.isError && p.productsError
  const retryToday = () => void p.today.refetch()
  return [
    p.canForecast && {
      href: routes.TRANSACTIONS,
      label: 'Omzet hari ini',
      loading: p.today.isPending,
      error: p.today.isError,
      value: typeof s?.revenueIdr === 'number' ? formatIdr(s.revenueIdr) : 'Tidak tersedia',
      subtext: p.insights.data
        ? `7 hari terakhir: ${formatIdr(p.insights.data.lastSevenDaysRevenueIdr)}`
        : p.insights.isError
          ? 'Rekap belum termuat'
          : 'Memuat rekap…',
      onRetry: retryToday
    },
    p.canForecast && {
      href: routes.TRANSACTIONS,
      label: 'Transaksi hari ini',
      loading: p.today.isPending,
      error: p.today.isError,
      value:
        typeof s?.transactionCount === 'number'
          ? formatNumberId(s.transactionCount)
          : 'Tidak tersedia',
      subtext: p.today.isPending
        ? 'Memuat transaksi…'
        : p.today.isError
          ? 'Belum termuat'
          : tx > 0
            ? `Rata-rata ${formatIdr(Math.round(rev / tx))}`
            : 'Belum ada transaksi tercatat',
      onRetry: retryToday
    },
    p.canProducts && {
      href: routes.PRODUCTS,
      label: 'Stok hampir habis',
      loading: stockLoading,
      error: stockError,
      value: formatNumberId(p.lowStockCount),
      subtext: stockLoading
        ? 'Memeriksa stok…'
        : stockError
          ? 'Data stok belum termuat'
          : p.lowStockCount > 0
            ? 'Klik untuk cek dan tambah stok'
            : 'Semua stok aman',
      onRetry: p.onRetryProducts
    },
    p.canAi && {
      href: routes.APPROVALS,
      label: 'Perlu keputusanmu',
      loading: p.today.isPending,
      error: p.today.isError,
      value:
        typeof s?.pendingApprovalCount === 'number'
          ? formatNumberId(s.pendingApprovalCount)
          : 'Tidak tersedia',
      subtext: p.today.isPending
        ? 'Memeriksa saran…'
        : p.today.isError
          ? 'Belum termuat'
          : pending > 0
            ? 'Menunggu jawabanmu'
            : 'Tidak ada yang menunggu',
      onRetry: retryToday
    }
  ].filter((x): x is Exclude<typeof x, false> => Boolean(x))
}

export function OverviewMetricBand(props: MetricBandProps) {
  const routes = useDashboardRoutes()
  const cells = buildMetricSpecs(props, routes)
  if (cells.length === 0) return null
  return (
    <Panel
      variant="muted"
      aria-label="Ringkasan angka toko"
      className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4"
    >
      {cells.map((cell) => (
        <MetricCell key={cell.label} {...cell} />
      ))}
    </Panel>
  )
}
