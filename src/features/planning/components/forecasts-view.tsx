'use client'

import { useState } from 'react'
import { CalendarIcon, TrendUpIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderLink } from '@/components/layout/page-header'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthMeQuery } from '@/features/auth'
import {
  PoFormSheet,
  useCatalogMutations,
  useProductsQuery,
  useSuppliersQuery
} from '@/features/catalog'
import { formatDateId, formatNumberId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { usePurchasePlanQuery } from '../hooks/use-planning'
import type { ForecastBacktest, PurchasePlan, PurchasePlanItem } from '../types'
import { BacktestChart } from './backtest-chart'
import { PurchasePlanCard } from './purchase-plan-card'

function BacktestCard({ backtest }: { backtest: ForecastBacktest }) {
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border pb-(--card-spacing)">
        <CardTitle>Ketepatan perkiraan ({backtest.evaluatedDays} hari terakhir)</CardTitle>
        <Badge variant={backtest.beatsNaive ? 'secondary' : 'outline'}>
          {backtest.beatsNaive
            ? 'Lebih tepat dari patokan minggu lalu'
            : 'Belum lebih tepat dari patokan minggu lalu'}
        </Badge>
      </CardHeader>
      <CardContent className="grid divide-y divide-border p-0 text-sm sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="flex flex-col gap-0.5 px-(--card-spacing) py-4">
          <span className="text-xs text-muted-foreground">Selisih rata-rata perkiraan</span>
          <span className="type-numeric text-base font-semibold text-foreground">
            {backtest.modelMae.toLocaleString('id-ID')} porsi/hari ({backtest.modelWmape}%)
          </span>
        </div>
        <div className="flex flex-col gap-0.5 px-(--card-spacing) py-4">
          <span className="text-xs text-muted-foreground">Jika memakai angka minggu lalu</span>
          <span className="type-numeric text-base font-semibold text-foreground">
            {backtest.naiveMae.toLocaleString('id-ID')} porsi/hari ({backtest.naiveWmape}%)
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

function upliftLabel(percent: number): string {
  if (percent > 0) return `+${percent}%`
  return percent < 0 ? `${percent}%` : 'Normal'
}

function BusyDaysCard({ days }: { days: PurchasePlan['busyDays'] }) {
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b border-border pb-(--card-spacing)">
        <CardTitle>Libur &amp; acara 14 hari ke depan</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {days.length > 0 ? (
          <ul className="divide-y divide-border">
            {days.map((day) => (
              <li
                key={day.date}
                className="flex items-center justify-between gap-3 px-(--card-spacing) py-3.5 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-icon-primary"
                  >
                    <CalendarIcon weight="duotone" className="size-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{day.titles.join(', ')}</p>
                    <p className="text-xs text-muted-foreground">{formatDateId(day.date)}</p>
                  </div>
                </div>
                <Badge variant="secondary" className="type-numeric shrink-0">
                  {day.upliftPercent > 0 && (
                    <TrendUpIcon
                      weight="duotone"
                      className="size-3.5"
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                  )}
                  <span>{upliftLabel(day.upliftPercent)}</span>
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-(--card-spacing)">
            <DataEmptyState
              title="Tidak ada libur atau acara"
              description="Belum ada jadwal hari libur atau acara yang memengaruhi perkiraan."
              className="py-8"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function MenuOutlookCard({ menus }: { menus: PurchasePlan['menus'] }) {
  const maxWeek = Math.max(1, ...menus.map((menu) => menu.weekUnits))
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border pb-(--card-spacing)">
        <CardTitle>Perkiraan terjual per menu</CardTitle>
        <div className="flex shrink-0 items-center gap-4 text-xs font-medium text-muted-foreground">
          <span className="w-12 text-right">Besok</span>
          <span className="w-12 text-right">7 hari</span>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-border">
          {menus.map((menu) => {
            const pct = Math.max(4, Math.round((menu.weekUnits / maxWeek) * 100))
            return (
              <li
                key={menu.productId}
                className="flex items-center justify-between gap-3 px-(--card-spacing) py-3.5 text-sm"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="truncate font-medium text-foreground">{menu.name}</p>
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full max-w-44 overflow-hidden rounded-full bg-secondary"
                  >
                    <div
                      className="h-full rounded-full bg-primary/70"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="type-numeric w-12 text-right text-muted-foreground">
                    {formatNumberId(menu.tomorrowUnits)}
                  </span>
                  <span className="type-numeric w-12 text-right font-semibold text-foreground">
                    {formatNumberId(menu.weekUnits)}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

export function ForecastsView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const canOrder = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'suppliers:manage'
  )
  const [selectedItem, setSelectedItem] = useState<PurchasePlanItem | null>(null)
  const query = usePurchasePlanQuery()
  const suppliersQuery = useSuppliersQuery({ limit: 100 }, canOrder)
  const productsQuery = useProductsQuery({ limit: 100 }, canOrder)
  const mutations = useCatalogMutations()
  const products = productsQuery.data?.items ?? []
  const prefill = selectedItem
    ? {
        productId: selectedItem.productId,
        supplierId: selectedItem.supplierId ?? '',
        qtyOrdered: selectedItem.suggestedQty > 0 ? selectedItem.suggestedQty : 10,
        unitCostIdr: products.find((item) => item.id === selectedItem.productId)?.costPriceIdr ?? 0
      }
    : undefined

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Perkiraan Ramai"
        description="Apa yang perlu dibeli, kapan paling lambat, dan hari apa yang bakal ramai."
        actions={
          <PageHeaderLink href={routes.CALENDAR} variant="outline">
            Kalender Toko
          </PageHeaderLink>
        }
      />

      {query.isPending && <DataLoadingState />}
      {query.isError && <DataErrorState onRetry={() => void query.refetch()} />}
      {query.data && (
        <>
          <PurchasePlanCard plan={query.data} onOrder={canOrder ? setSelectedItem : null} />
          {query.data.backtest && (
            <>
              <BacktestCard backtest={query.data.backtest} />
              <BacktestChart
                points={query.data.backtest.points}
                onRetry={() => void query.refetch()}
              />
            </>
          )}
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <BusyDaysCard days={query.data.busyDays} />
            {query.data.menus.length > 0 && <MenuOutlookCard menus={query.data.menus} />}
          </div>
        </>
      )}

      {canOrder && (
        <PoFormSheet
          open={Boolean(selectedItem)}
          onOpenChange={(open) => {
            if (!open) setSelectedItem(null)
          }}
          prefill={prefill}
          suppliers={suppliersQuery.data?.items ?? []}
          suppliersStatus={suppliersQuery.status}
          products={products}
          productsStatus={productsQuery.status}
          pending={mutations.createPo.isPending}
          onCreate={async (payload) => {
            await mutations.createPo.mutateAsync(payload)
          }}
        />
      )}
    </div>
  )
}
