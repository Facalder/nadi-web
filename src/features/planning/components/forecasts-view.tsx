'use client'

import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderLink } from '@/components/layout/page-header'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { useAuthMeQuery } from '@/features/auth'
import { formatDateId, formatNumberId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { usePurchasePlanQuery } from '../hooks/use-planning'
import type { PurchasePlan } from '../types'
import { PurchasePlanCard } from './purchase-plan-card'

function upliftLabel(percent: number): string {
  if (percent > 0) return `Ramai +${percent}%`
  return percent < 0 ? `Sepi ${percent}%` : 'Seperti biasa'
}

function BusyDaysCard({ days }: { days: PurchasePlan['busyDays'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Libur dan acara 14 hari ke depan</CardTitle>
      </CardHeader>
      <CardContent>
        {days.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border">
            {days.map((day) => (
              <li
                key={day.date}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <span className="flex flex-col">
                  <span className="font-medium text-foreground">{day.titles.join(', ')}</span>
                  <span className="text-muted-foreground">{formatDateId(day.date)}</span>
                </span>
                <Badge variant="secondary">{upliftLabel(day.upliftPercent)}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Tidak ada libur atau acara.</p>
        )}
      </CardContent>
    </Card>
  )
}

function MenuOutlookCard({ menus }: { menus: PurchasePlan['menus'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Perkiraan laku per menu</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Menu</TableHead>
              <TableHead className="text-right">Besok</TableHead>
              <TableHead className="text-right">7 hari</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {menus.map((menu) => (
              <TableRow key={menu.productId}>
                <TableCell className="font-medium whitespace-normal text-foreground">
                  {menu.name}
                </TableCell>
                <TableCell className="type-numeric text-right">
                  {formatNumberId(menu.tomorrowUnits)}
                </TableCell>
                <TableCell className="type-numeric text-right">
                  {formatNumberId(menu.weekUnits)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
  const query = usePurchasePlanQuery()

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
          <PurchasePlanCard
            plan={query.data}
            orderBase={canOrder ? routes.PURCHASE_ORDERS : null}
          />
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <BusyDaysCard days={query.data.busyDays} />
            {query.data.menus.length > 0 && <MenuOutlookCard menus={query.data.menus} />}
          </div>
        </>
      )}
    </div>
  )
}
