'use client'

import { Panel } from '@/components/ui/panel'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LatestInsightAlert } from '@/features/approvals'
import { useAuthMeQuery } from '@/features/auth'
import { formatDateId, formatIdr, formatNumberId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { cn } from 'cn'
import { useAutoInitialScan, useOverviewData } from '../hooks/use-overview'
import type { DailyChartPoint, RollupEntry } from '../types'
import { AssistantSummary } from './assistant-summary'
import { OverviewActionList } from './overview-action-list'
import { OverviewRevenueChart } from './overview-revenue-chart'

type TodayQuery = ReturnType<typeof useOverviewData>['today']

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })

function toChartData(rows: readonly RollupEntry[]): DailyChartPoint[] {
  return rows
    .map((row) => {
      const parsed = new Date(`${row.businessDate}T00:00:00`)
      return {
        date: row.businessDate,
        label: Number.isNaN(parsed.getTime())
          ? row.businessDate
          : shortDateFormatter.format(parsed),
        revenue: row.netRevenueIdr,
        unitsSold: row.unitsSold
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

function formatTodayValue(
  today: TodayQuery,
  value: number | null | undefined,
  format: (value: number) => string
): string {
  if (today.isPending) return '…'
  if (today.isError) return 'Belum termuat'
  return value === null || value === undefined ? 'Tidak tersedia' : format(value)
}

function OverviewMetricBand({
  rangeDays,
  today,
  periodRevenue,
  lowStockCount,
  canProducts
}: {
  rangeDays: 7 | 30
  today: TodayQuery
  periodRevenue: number
  lowStockCount: number
  canProducts: boolean
}) {
  const routes = useDashboardRoutes()
  const summary = today.isError ? undefined : today.data
  const todayRevenue = summary?.revenueIdr ?? 0
  const todayTx = summary?.transactionCount ?? 0
  const pendingCount = summary?.pendingApprovalCount ?? 0
  const cellClass =
    'flex min-w-0 flex-col gap-1 bg-card p-5 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
  return (
    <Panel
      variant="muted"
      aria-label="Ringkasan angka toko"
      className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-4"
    >
      <Link href={routes.TRANSACTIONS} className={cellClass}>
        <span className="text-sm font-medium text-muted-foreground">Omzet hari ini</span>
        <span className="type-heading type-numeric text-foreground">
          {formatTodayValue(today, summary?.revenueIdr, formatIdr)}
        </span>
        <span className="text-sm text-muted-foreground">
          {rangeDays} hari terakhir: {formatIdr(periodRevenue)}
        </span>
      </Link>
      <Link href={routes.TRANSACTIONS} className={cellClass}>
        <span className="text-sm font-medium text-muted-foreground">Transaksi hari ini</span>
        <span className="type-heading type-numeric text-foreground">
          {formatTodayValue(today, summary?.transactionCount, formatNumberId)}
        </span>
        <span className="text-sm text-muted-foreground">
          {todayTx > 0
            ? `Rata-rata ${formatIdr(Math.round(todayRevenue / todayTx))}`
            : summary?.transactionCount === 0
              ? 'Belum ada transaksi tercatat'
              : 'Jumlah struk yang dibayar'}
        </span>
      </Link>
      <Link href={routes.PRODUCTS} className={cellClass}>
        <span className="text-sm font-medium text-muted-foreground">Stok hampir habis</span>
        <span className="type-heading type-numeric text-foreground">
          {canProducts ? formatNumberId(lowStockCount) : '0'}
        </span>
        <span className="text-sm text-muted-foreground">
          {lowStockCount > 0 ? 'Klik untuk cek dan tambah stok' : 'Semua stok aman'}
        </span>
      </Link>
      <Link href={routes.APPROVALS} className={cellClass}>
        <span className="text-sm font-medium text-muted-foreground">Perlu keputusanmu</span>
        <span className="type-heading type-numeric text-foreground">
          {formatTodayValue(today, summary?.pendingApprovalCount, formatNumberId)}
        </span>
        <span className="text-sm text-muted-foreground">
          {pendingCount > 0
            ? 'Menunggu jawabanmu'
            : summary?.pendingApprovalCount === 0
              ? 'Tidak ada yang menunggu'
              : 'Buka halaman Perlu Keputusan'}
        </span>
      </Link>
    </Panel>
  )
}

function OverviewChartCard({
  canForecast,
  rangeDays,
  onRangeChange,
  rollups,
  chartData
}: {
  canForecast: boolean
  rangeDays: 7 | 30
  onRangeChange: (d: 7 | 30) => void
  rollups: ReturnType<typeof useOverviewData>['rollups']
  chartData: DailyChartPoint[]
}) {
  const routes = useDashboardRoutes()
  if (!canForecast) return null
  return (
    <section aria-label="Perkembangan omzet" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="type-title text-foreground">Perkembangan omzet</h3>
          <p className="text-sm text-muted-foreground">Penjualan bersih berdasarkan rekap harian</p>
        </div>
        <Tabs
          value={String(rangeDays)}
          onValueChange={(value) => onRangeChange(value === '30' ? 30 : 7)}
        >
          <TabsList aria-label="Rentang waktu omzet">
            <TabsTrigger value="7">7 hari</TabsTrigger>
            <TabsTrigger value="30">30 hari</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {rollups.isPending ? (
        <DataLoadingState rows={4} />
      ) : rollups.isError ? (
        <DataErrorState onRetry={() => void rollups.refetch()} />
      ) : chartData.length === 0 ? (
        <DataEmptyState
          title="Belum ada penjualan"
          description="Catat transaksi di Kasir atau impor data lama untuk melihat grafik omzet."
          action={
            <Link href={routes.IMPORTS} className={cn(buttonVariants({ variant: 'outline' }))}>
              Impor data lama
            </Link>
          }
        />
      ) : (
        <Card>
          <CardContent>
            <OverviewRevenueChart data={chartData} />
          </CardContent>
        </Card>
      )}
    </section>
  )
}

export function OverviewView() {
  const routes = useDashboardRoutes()
  const { openQuickAction } = useQuickActions()
  const [rangeDays, setRangeDays] = useState<7 | 30>(7)
  const [todayDate] = useState(() => new Date())
  const meQuery = useAuthMeQuery(true)
  const me = meQuery.data
  const permissions = me?.activeWorkspace?.effectivePermissions ?? []
  const canCashflow = hasPermission(permissions, 'cashflow:manage')
  const data = useOverviewData(rangeDays, permissions)
  useAutoInitialScan(
    me?.activeWorkspace?.workspaceId,
    hasPermission(permissions, 'ai:approve_draft'),
    data.today.data?.hasBeenScanned
  )
  const chartData = useMemo(() => toChartData(data.rollups.data ?? []), [data.rollups.data])
  const periodRevenue = useMemo(
    () => chartData.reduce((sum, item) => sum + item.revenue, 0),
    [chartData]
  )
  const lowStockItems = useMemo(
    () => (data.products.data?.items ?? []).filter((i) => i.availableQty <= i.minStockThreshold),
    [data.products.data?.items]
  )
  const hasOpenShift = data.today.isError ? undefined : data.today.data?.hasOpenShift
  const unreadInsights = data.unreadInsights.data?.items ?? []
  const pendingProposals = data.pendingProposals.data?.items ?? []

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Halo, ${me?.user.name.split(' ')[0] ?? 'Pemilik'}`}
        description={
          <>
            {formatDateId(todayDate)}
            {typeof hasOpenShift === 'boolean' &&
              ` · Shift kasir ${hasOpenShift ? 'sedang buka' : 'belum dibuka'}`}
          </>
        }
        actions={
          <>
            <PageHeaderLink href={routes.POS}>Buka Kasir</PageHeaderLink>
            {canCashflow ? (
              <PageHeaderButton
                variant="outline"
                onClick={() => openQuickAction({ kind: 'cashflow', entryType: 'expense' })}
              >
                Catat Pengeluaran
              </PageHeaderButton>
            ) : (
              <PageHeaderLink href={routes.FINANCE} variant="outline">
                Catat Pengeluaran
              </PageHeaderLink>
            )}
          </>
        }
      />
      {data.canAi && unreadInsights[0] && (
        <LatestInsightAlert
          insight={unreadInsights[0]}
          extraUnreadCount={Math.max(0, unreadInsights.length - 1)}
          showApprovalsLink={pendingProposals.length > 0}
        />
      )}
      <OverviewMetricBand
        rangeDays={rangeDays}
        today={data.today}
        periodRevenue={periodRevenue}
        lowStockCount={
          data.today.isError
            ? lowStockItems.length
            : (data.today.data?.lowStockCount ?? lowStockItems.length)
        }
        canProducts={data.canProducts}
      />
      <section aria-label="Hal yang perlu dicek" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="type-title text-foreground">Perlu dicek hari ini</h3>
          {data.canAi && (
            <Link href={routes.APPROVALS} className={cn(buttonVariants({ variant: 'ghost' }))}>
              Lihat semua keputusan
            </Link>
          )}
        </div>
        <OverviewActionList
          proposals={pendingProposals}
          lowStock={lowStockItems}
          insights={unreadInsights.slice(1)}
          canManageStock={hasPermission(permissions, 'products:manage')}
          canCreateOrder={hasPermission(permissions, 'suppliers:manage')}
        />
      </section>
      <OverviewChartCard
        canForecast={data.canForecast}
        rangeDays={rangeDays}
        onRangeChange={setRangeDays}
        rollups={data.rollups}
        chartData={chartData}
      />
      <AssistantSummary canAi={data.canAi} canForecast={data.canForecast} />
    </div>
  )
}
