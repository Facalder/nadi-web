'use client'

import Link from 'next/link'
import type { ComponentType } from 'react'
import { CheckCircleIcon, PackageIcon, ReceiptIcon, WalletIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import { Skeleton } from '@/components/ui/skeleton'
import { formatIdr, formatNumberId } from '@/shared/format'
import { cn } from 'cn'
import type { useOverviewData } from '../hooks/use-overview'

type TodayQuery = ReturnType<typeof useOverviewData>['today']
type InsightsQuery = ReturnType<typeof useOverviewData>['insights']
type MetricIcon = ComponentType<{
  weight?: 'duotone'
  className?: string
  'aria-hidden'?: boolean
}>

const CELL_CLASS =
  'flex min-w-0 flex-col gap-1.5 bg-card p-4 sm:p-5 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

function MetricCell({
  href,
  label,
  icon: Icon,
  tone = 'primary',
  loading,
  error,
  value,
  subtext,
  onRetry
}: {
  href: string
  label: string
  icon: MetricIcon
  tone?: 'primary' | 'amber' | 'accent'
  loading: boolean
  error: boolean
  value: string
  subtext: string
  onRetry?: () => void
}) {
  return (
    <Link href={href} className={CELL_CLASS}>
      <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Icon
          weight="duotone"
          aria-hidden={true}
          className={cn(
            'size-4 shrink-0',
            tone === 'amber'
              ? 'text-amber-600 dark:text-amber-400'
              : tone === 'accent'
                ? 'text-brand-accent'
                : ''
          )}
        />
        <span className="truncate">{label}</span>
      </span>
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
  lowStockMenuCount: number
  lowStockRawCount: number
  canForecast: boolean
  canProducts: boolean
  canAi: boolean
  productsLoading: boolean
  productsError: boolean
  onRetryProducts: () => void
}

function formatLowStockSubtext(total: number, menuCount: number, rawCount: number): string {
  if (total <= 0) return 'Semua stok aman'
  if (menuCount > 0 && rawCount > 0) return `${menuCount} menu · ${rawCount} bahan baku`
  if (rawCount > 0) return `${rawCount} bahan baku menipis`
  if (menuCount > 0) return `${menuCount} menu jual menipis`
  return 'Perlu ditambah'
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
      icon: WalletIcon,
      loading: p.today.isPending,
      error: p.today.isError,
      value: typeof s?.revenueIdr === 'number' ? formatIdr(s.revenueIdr) : 'Tidak tersedia',
      subtext: p.insights.data
        ? `7 hari: ${formatIdr(p.insights.data.lastSevenDaysRevenueIdr)}`
        : p.insights.isError
          ? 'Rekap belum termuat'
          : 'Memuat rekap…',
      onRetry: retryToday
    },
    p.canForecast && {
      href: routes.TRANSACTIONS,
      label: 'Transaksi',
      icon: ReceiptIcon,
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
            : 'Belum ada transaksi',
      onRetry: retryToday
    },
    p.canProducts && {
      href:
        p.lowStockRawCount > 0 && p.lowStockMenuCount === 0 ? routes.PRODUCTS_RAW : routes.PRODUCTS,
      label: 'Stok menipis',
      icon: PackageIcon,
      tone: p.lowStockCount > 0 ? ('amber' as const) : ('primary' as const),
      loading: stockLoading,
      error: stockError,
      value: formatNumberId(p.lowStockCount),
      subtext: stockLoading
        ? 'Memeriksa stok…'
        : stockError
          ? 'Stok belum termuat'
          : formatLowStockSubtext(p.lowStockCount, p.lowStockMenuCount, p.lowStockRawCount),
      onRetry: p.onRetryProducts
    },
    p.canAi && {
      href: routes.APPROVALS,
      label: 'Perlu keputusan',
      icon: CheckCircleIcon,
      tone: pending > 0 ? ('accent' as const) : ('primary' as const),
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
            : 'Semua selesai',
      onRetry: retryToday
    }
  ].filter((x): x is Exclude<typeof x, false> => Boolean(x))
}

export function OverviewMetricBand(props: MetricBandProps) {
  const routes = useDashboardRoutes()
  const cells = buildMetricSpecs(props, routes)
  if (cells.length === 0) return null
  const gridClass =
    cells.length === 1
      ? 'grid-cols-1'
      : cells.length === 2
        ? 'grid-cols-1 @md:grid-cols-2'
        : cells.length === 3
          ? 'grid-cols-1 @md:grid-cols-3'
          : 'grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4'
  return (
    <div className="@container">
      <Panel
        variant="muted"
        aria-label="Ringkasan angka toko"
        className={cn('grid gap-px bg-border', gridClass)}
      >
        {cells.map((cell) => (
          <MetricCell key={cell.label} {...cell} />
        ))}
      </Panel>
    </div>
  )
}
