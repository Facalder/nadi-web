'use client'

import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { CloseShiftDialog, OpenShiftDialog } from '@/components/layout/shift-dialogs'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useFinanceMutations, useShiftsQuery } from '../hooks/use-finance'
import type { ShiftItem } from '../types'

const SHIFT_FILTERS: readonly OwnerTableFilterDef<ShiftItem>[] = [
  {
    key: 'status',
    label: 'Filter Status Shift',
    options: [
      { value: 'open', label: 'Sedang buka' },
      { value: 'closed', label: 'Sudah tutup' }
    ],
    matches: (row, selected) => selected.includes(row.status)
  },
  {
    key: 'variance',
    label: 'Filter Selisih Kas',
    options: [
      { value: 'diff', label: 'Ada selisih' },
      { value: 'match', label: 'Sesuai (Rp0)' }
    ],
    matches: (row, selected) => {
      if (row.status !== 'closed' || row.varianceIdr === null) return false
      return selected.includes(row.varianceIdr !== 0 ? 'diff' : 'match')
    }
  }
]

const SHIFT_SORTS: readonly OwnerTableSortDef<ShiftItem>[] = [
  {
    value: 'openedAt',
    label: 'Waktu Buka',
    compare: (a, b) => a.openedAt.localeCompare(b.openedAt)
  },
  {
    value: 'openingCash',
    label: 'Modal Awal',
    compare: (a, b) => a.openingCashIdr - b.openingCashIdr
  },
  {
    value: 'variance',
    label: 'Selisih',
    compare: (a, b) => Math.abs(a.varianceIdr ?? 0) - Math.abs(b.varianceIdr ?? 0)
  }
]

const SHIFT_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'status', label: 'Status' },
  { id: 'openingCash', label: 'Modal Awal' },
  { id: 'expectedCash', label: 'Uang Sistem' },
  { id: 'actualCash', label: 'Uang Hitungan' },
  { id: 'variance', label: 'Selisih' }
]

const matchesShiftSearch = (row: ShiftItem, q: string) =>
  formatDateTimeId(row.openedAt).toLowerCase().includes(q) ||
  (row.closedAt ? formatDateTimeId(row.closedAt).toLowerCase().includes(q) : false)

function ShiftTableRow({
  shift,
  visibleCols
}: {
  shift: ShiftItem
  visibleCols: Record<string, boolean>
}) {
  const variance = shift.varianceIdr ?? 0
  const hasDiff = shift.status === 'closed' && variance !== 0
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{formatDateTimeId(shift.openedAt)}</span>
          {shift.closedAt && (
            <span className="text-xs text-muted-foreground">
              Tutup: {formatDateTimeId(shift.closedAt)}
            </span>
          )}
        </div>
      </TableCell>
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={shift.status === 'open' ? 'active' : 'muted'}
            label={shift.status === 'open' ? 'Sedang buka' : 'Sudah tutup'}
          />
        </TableCell>
      )}
      {visibleCols.openingCash && (
        <TableCell className="type-numeric text-right">{formatIdr(shift.openingCashIdr)}</TableCell>
      )}
      {visibleCols.expectedCash && (
        <TableCell className="type-numeric text-right">
          {shift.expectedCashIdr !== null ? formatIdr(shift.expectedCashIdr) : '…'}
        </TableCell>
      )}
      {visibleCols.actualCash && (
        <TableCell className="type-numeric text-right">
          {shift.actualCashIdr !== null ? formatIdr(shift.actualCashIdr) : '…'}
        </TableCell>
      )}
      {visibleCols.variance && (
        <TableCell className="type-numeric text-right">
          {shift.status === 'closed' && shift.varianceIdr === null ? (
            <span className="text-muted-foreground">Belum dihitung</span>
          ) : shift.status === 'closed' ? (
            <span className={hasDiff ? 'font-semibold text-destructive' : 'text-foreground'}>
              {variance > 0 ? '+' : ''}
              {formatIdr(variance)}
            </span>
          ) : (
            <span className="text-muted-foreground">…</span>
          )}
        </TableCell>
      )}
    </TableRow>
  )
}

export function ShiftsView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canShift = hasPermission(permissions, 'pos:shift')
  const canCashflow = hasPermission(permissions, 'cashflow:read')
  const cursor = useCursorStack()
  const query = useShiftsQuery({ cursor: cursor.currentCursor, limit: 50 })
  const mutations = useFinanceMutations()
  const items = query.data?.items ?? []
  const openShiftRow = items.find((item) => item.status === 'open') ?? null
  const [openModal, setOpenModal] = useState(false)
  const [closeModal, setCloseModal] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Riwayat Shift"
        description="Pantau modal awal, uang sistem, dan selisih kas setiap tutup shift."
        actions={
          <>
            {canShift && openShiftRow && (
              <PageHeaderButton onClick={() => setCloseModal(true)}>Tutup Shift</PageHeaderButton>
            )}
            {canShift && !openShiftRow && (
              <PageHeaderButton onClick={() => setOpenModal(true)}>Buka Shift</PageHeaderButton>
            )}
            <PageHeaderLink href={routes.POS} variant="outline">
              Buka Kasir
            </PageHeaderLink>
            {canCashflow && (
              <PageHeaderLink href={routes.FINANCE} variant="outline">
                Catat Pengeluaran
              </PageHeaderLink>
            )}
          </>
        }
      />
      <OwnerDataTable
        rows={items}
        getRowId={(shift) => shift.id}
        searchName="shift-search"
        searchPlaceholder="Cari tanggal atau waktu shift…"
        matchesSearch={matchesShiftSearch}
        filters={SHIFT_FILTERS}
        sortOptions={SHIFT_SORTS}
        defaultSortBy="openedAt"
        defaultSortDir="desc"
        columns={SHIFT_COLUMNS}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada riwayat shift"
        emptyDescription="Shift akan tercatat setiap kali kasir membuka dan menutup laci uang di menu Kasir."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Waktu Buka</TableHead>
            {visibleCols.status && <TableHead>Status</TableHead>}
            {visibleCols.openingCash && <TableHead className="text-right">Modal Awal</TableHead>}
            {visibleCols.expectedCash && <TableHead className="text-right">Uang Sistem</TableHead>}
            {visibleCols.actualCash && <TableHead className="text-right">Uang Hitungan</TableHead>}
            {visibleCols.variance && <TableHead className="text-right">Selisih</TableHead>}
          </TableRow>
        )}
        renderRow={(shift, visibleCols) => (
          <ShiftTableRow shift={shift} visibleCols={visibleCols} />
        )}
      />
      <OpenShiftDialog
        open={openModal}
        pending={mutations.openShift.isPending}
        onOpenChange={setOpenModal}
        onSubmit={async (values) => {
          await mutations.openShift.mutateAsync(values)
        }}
      />
      <CloseShiftDialog
        shift={closeModal ? openShiftRow : null}
        pending={mutations.closeShift.isPending}
        onOpenChange={setCloseModal}
        onSubmit={async (values) => {
          await mutations.closeShift.mutateAsync(values)
        }}
      />
    </div>
  )
}
