'use client'

import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { formatDateId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'
import { useForecastsQuery, usePlanningMutations } from '../hooks/use-planning'
import type { ForecastItem } from '../types'

const FORECAST_FILTERS: readonly OwnerTableFilterDef<ForecastItem>[] = [
  {
    key: 'risk',
    label: 'Filter Risiko Stok Habis',
    options: [
      { value: 'high', label: 'Tinggi (70%+)' },
      { value: 'medium', label: 'Sedang (40–69%)' },
      { value: 'low', label: 'Aman (<40%)' }
    ],
    matches: (row, selected) => {
      const bucket =
        row.stockoutRiskScore >= 70 ? 'high' : row.stockoutRiskScore >= 40 ? 'medium' : 'low'
      return selected.includes(bucket)
    }
  }
]

const FORECAST_SORTS: readonly OwnerTableSortDef<ForecastItem>[] = [
  {
    value: 'targetDate',
    label: 'Tanggal',
    compare: (a, b) => a.targetDate.localeCompare(b.targetDate)
  },
  {
    value: 'predictedUnits',
    label: 'Perkiraan Laku',
    compare: (a, b) => a.predictedUnits - b.predictedUnits
  },
  {
    value: 'stockoutRiskScore',
    label: 'Risiko Habis',
    compare: (a, b) => a.stockoutRiskScore - b.stockoutRiskScore
  }
]

const FORECAST_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'date', label: 'Tanggal' },
  { id: 'predicted', label: 'Perkiraan Laku' },
  { id: 'risk', label: 'Risiko Habis' },
  { id: 'factors', label: 'Faktor Kalender' }
]

const matchesForecastSearch = (row: ForecastItem, q: string) =>
  row.productName.toLowerCase().includes(q) ||
  row.calendarFactors.some((f) => f.title.toLowerCase().includes(q))

export function ForecastsView() {
  const meQuery = useAuthMeQuery(true)
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'forecast:manage'
  )
  const cursor = useCursorStack()
  const query = useForecastsQuery(cursor.currentCursor)
  const mutations = usePlanningMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Perkiraan Ramai"
        description="Perkiraan penjualan 7 hari ke depan agar kamu tahu barang mana yang perlu disiapkan."
        actions={
          <>
            {canManage && (
              <PageHeaderButton
                disabled={mutations.generate.isPending}
                onClick={() => mutations.generate.mutate(7)}
              >
                {mutations.generate.isPending ? 'Menghitung…' : 'Hitung Ulang Perkiraan'}
              </PageHeaderButton>
            )}
            <PageHeaderLink href={ROUTES.CALENDAR} variant="outline">
              Kalender Toko
            </PageHeaderLink>
          </>
        }
      />

      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="forecast-search"
        searchPlaceholder="Cari nama barang atau faktor kalender…"
        matchesSearch={matchesForecastSearch}
        filters={FORECAST_FILTERS}
        sortOptions={FORECAST_SORTS}
        defaultSortBy="stockoutRiskScore"
        defaultSortDir="desc"
        columns={FORECAST_COLUMNS}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada perkiraan ramai"
        emptyDescription="Klik Hitung Ulang Perkiraan setelah ada catatan penjualan atau impor data lama."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Barang</TableHead>
            {visibleCols.date && <TableHead>Tanggal</TableHead>}
            {visibleCols.predicted && <TableHead className="text-right">Perkiraan Laku</TableHead>}
            {visibleCols.risk && <TableHead>Risiko Habis</TableHead>}
            {visibleCols.factors && <TableHead>Faktor Kalender</TableHead>}
          </TableRow>
        )}
        renderRow={(item, visibleCols) => (
          <TableRow>
            <TableCell className="font-medium text-foreground">{item.productName}</TableCell>
            {visibleCols.date && (
              <TableCell className="text-sm text-muted-foreground">
                {formatDateId(item.targetDate)}
              </TableCell>
            )}
            {visibleCols.predicted && (
              <TableCell className="type-numeric text-right font-semibold">
                {item.predictedUnits} ({item.lowerBoundUnits}–{item.upperBoundUnits})
              </TableCell>
            )}
            {visibleCols.risk && (
              <TableCell>
                <TableStatusBadge
                  tone={
                    item.stockoutRiskScore >= 70
                      ? 'danger'
                      : item.stockoutRiskScore >= 40
                        ? 'warn'
                        : 'active'
                  }
                  label={
                    item.stockoutRiskScore >= 70
                      ? `Tinggi (${item.stockoutRiskScore}%)`
                      : item.stockoutRiskScore >= 40
                        ? `Sedang (${item.stockoutRiskScore}%)`
                        : `Aman (${item.stockoutRiskScore}%)`
                  }
                />
              </TableCell>
            )}
            {visibleCols.factors && (
              <TableCell className="text-sm text-muted-foreground">
                {item.calendarFactors.length > 0
                  ? item.calendarFactors.map((f) => f.title).join(', ')
                  : 'Hari biasa'}
              </TableCell>
            )}
          </TableRow>
        )}
      />
    </div>
  )
}
