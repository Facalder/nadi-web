'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ReceiptIcon, StorefrontIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { buttonVariants } from '@/components/ui/button'
import { LatestInsightAlert } from '@/features/approvals'
import { useAuthMeQuery } from '@/features/auth'
import { formatDateId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { cn } from 'cn'
import { selectCurrentInsights } from '../hooks/select-current-insights'
import { useInsightFilters } from '../hooks/use-insight-filters'
import { useAutoInitialScan, useOverviewData } from '../hooks/use-overview'
import { AssistantSummary } from './assistant-summary'
import { OverviewActionList } from './overview-action-list'
import { OverviewInsights } from './overview-insights'
import { OverviewMetricBand } from './overview-metric-band'

function useOverviewActionStatus(data: ReturnType<typeof useOverviewData>) {
  const actionLoading =
    (data.canAi && (data.pendingProposals.isPending || data.unreadInsights.isPending)) ||
    (data.canProducts && data.products.isPending)
  const actionError =
    (data.canAi && (data.pendingProposals.isError || data.unreadInsights.isError)) ||
    (data.canProducts && data.products.isError)
  const retryActions = () => {
    if (data.canAi) {
      void data.pendingProposals.refetch()
      void data.unreadInsights.refetch()
    }
    if (data.canProducts) void data.products.refetch()
  }
  return { actionLoading, actionError, retryActions }
}

function splitLowStock(items: ReturnType<typeof useOverviewData>['products']['data']) {
  const low = (items?.items ?? []).filter((i) => i.availableQty <= i.minStockThreshold)
  const rawCount = low.filter((i) => i.itemType === 'raw_material').length
  return { low, menuCount: low.length - rawCount, rawCount }
}

export function OverviewView() {
  const routes = useDashboardRoutes()
  const { openQuickAction } = useQuickActions()
  const [todayDate] = useState(() => new Date())
  const me = useAuthMeQuery(true).data
  const permissions = me?.activeWorkspace?.effectivePermissions ?? []
  const canCashflow = hasPermission(permissions, 'cashflow:manage')
  const filters = useInsightFilters()
  const data = useOverviewData(filters.query, permissions)
  useAutoInitialScan(
    me?.activeWorkspace?.workspaceId,
    hasPermission(permissions, 'ai:approve_draft'),
    data.today.data?.hasBeenScanned
  )
  const stock = useMemo(() => splitLowStock(data.products.data), [data.products.data])
  const lowStockItems = stock.low
  const hasOpenShift = data.today.isError ? undefined : data.today.data?.hasOpenShift
  const unreadInsights = selectCurrentInsights(
    data.unreadInsights.data?.items ?? [],
    lowStockItems.length > 0
  )
  const pendingProposals = data.pendingProposals.data?.items ?? []
  const { actionLoading, actionError, retryActions } = useOverviewActionStatus(data)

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
            <PageHeaderLink href={routes.POS} className="gap-1.5">
              <StorefrontIcon weight="duotone" aria-hidden="true" />
              <span>Buka Kasir</span>
            </PageHeaderLink>
            {canCashflow ? (
              <PageHeaderButton
                variant="outline"
                className="gap-1.5"
                onClick={() => openQuickAction({ kind: 'cashflow', entryType: 'expense' })}
              >
                <ReceiptIcon weight="duotone" aria-hidden="true" />
                <span>Catat Pengeluaran</span>
              </PageHeaderButton>
            ) : (
              <PageHeaderLink href={routes.FINANCE} variant="outline" className="gap-1.5">
                <ReceiptIcon weight="duotone" aria-hidden="true" />
                <span>Catat Pengeluaran</span>
              </PageHeaderLink>
            )}
          </>
        }
      />
      <OverviewMetricBand
        today={data.today}
        insights={data.insights}
        lowStockCount={
          data.today.isError
            ? lowStockItems.length
            : (data.today.data?.lowStockCount ?? lowStockItems.length)
        }
        lowStockMenuCount={stock.menuCount}
        lowStockRawCount={stock.rawCount}
        canForecast={data.canForecast}
        canProducts={data.canProducts}
        canAi={data.canAi}
        productsLoading={data.products.isPending}
        productsError={data.products.isError}
        onRetryProducts={() => {
          void data.today.refetch()
          void data.products.refetch()
        }}
      />
      {!actionLoading && data.canAi && unreadInsights[0] && (
        <LatestInsightAlert
          insight={unreadInsights[0]}
          extraUnreadCount={Math.max(0, unreadInsights.length - 1)}
          showApprovalsLink={pendingProposals.length > 0}
        />
      )}
      <div
        className={cn(
          'grid grid-cols-1 items-start gap-6',
          (data.canAi || data.canForecast) && '@4xl/main:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]'
        )}
      >
        <section aria-label="Hal yang perlu dicek" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="type-title text-foreground">Perlu dicek hari ini</h3>
            {data.canAi && (
              <Link href={routes.APPROVALS} className={cn(buttonVariants({ variant: 'ghost' }))}>
                Semua keputusan
              </Link>
            )}
          </div>
          <OverviewActionList
            proposals={pendingProposals}
            lowStock={lowStockItems}
            insights={unreadInsights.slice(1)}
            isLoading={actionLoading}
            isError={actionError}
            onRetry={retryActions}
            canManageStock={hasPermission(permissions, 'products:manage')}
            canCreateOrder={hasPermission(permissions, 'suppliers:manage')}
          />
        </section>
        <AssistantSummary canAi={data.canAi} canForecast={data.canForecast} />
      </div>
      {data.canForecast ? <OverviewInsights insights={data.insights} filters={filters} /> : null}
    </div>
  )
}
