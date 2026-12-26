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
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { CASHFLOW_CATEGORIES, CASHFLOW_ENTRY_TYPES, type CashflowEntrySource } from '@/shared/enums'
import {
  CASHFLOW_CATEGORY_LABELS,
  CASHFLOW_TYPE_LABELS,
  formatDateTimeId,
  formatIdr
} from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useCashflowQuery, useFinanceMutations, useShiftsQuery } from '../hooks/use-finance'
import type { CashflowItem } from '../types'
import { CashflowFormSheet } from './cashflow-form-sheet'
import { CashflowSummaryStrip } from './cashflow-summary-strip'

const CASHFLOW_SOURCE_LABELS: Record<CashflowEntrySource, string> = {
  manual: 'Catat Manual',
  csv_import: 'Impor CSV',
  excel_import: 'Impor Excel',
  purchase_order: 'Belanja Stok'
}

const CASHFLOW_FILTERS: readonly OwnerTableFilterDef<CashflowItem>[] = [
  {
    key: 'entryType',
    label: 'Filter Jenis Arus',
    options: CASHFLOW_ENTRY_TYPES.map((t) => ({ value: t, label: CASHFLOW_TYPE_LABELS[t] })),
    matches: (row, selected) => selected.includes(row.entryType)
  },
  {
    key: 'category',
    label: 'Filter Kategori',
    options: CASHFLOW_CATEGORIES.map((c) => ({ value: c, label: CASHFLOW_CATEGORY_LABELS[c] })),
    matches: (row, selected) => selected.includes(row.category)
  }
]

const CASHFLOW_SORTS: readonly OwnerTableSortDef<CashflowItem>[] = [
  {
    value: 'occurredAt',
    label: 'Waktu',
    compare: (a, b) => a.occurredAt.localeCompare(b.occurredAt)
  },
  { value: 'amountIdr', label: 'Nominal', compare: (a, b) => a.amountIdr - b.amountIdr },
  {
    value: 'description',
    label: 'Keterangan',
    compare: (a, b) => a.description.localeCompare(b.description)
  }
]

const CASHFLOW_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'type', label: 'Jenis' },
  { id: 'occurredAt', label: 'Waktu' },
  { id: 'amount', label: 'Nominal' }
]

const matchesCashflowSearch = (row: CashflowItem, q: string) =>
  row.description.toLowerCase().includes(q) ||
  CASHFLOW_CATEGORY_LABELS[row.category].toLowerCase().includes(q)

function CashflowTableRow({
  item,
  visibleCols,
  canManage,
  onDelete
}: {
  item: CashflowItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onDelete: () => void
}) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{item.description}</span>
          <span className="text-xs text-muted-foreground">
            {CASHFLOW_CATEGORY_LABELS[item.category]} · {CASHFLOW_SOURCE_LABELS[item.entrySource]}
            {item.shiftId ? ' · Laci shift' : ''}
          </span>
        </div>
      </TableCell>
      {visibleCols.type && (
        <TableCell>
          <TableStatusBadge
            tone={item.entryType === 'expense' ? 'danger' : 'active'}
            label={CASHFLOW_TYPE_LABELS[item.entryType]}
          />
        </TableCell>
      )}
      {visibleCols.occurredAt && (
        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateTimeId(item.occurredAt)}
        </TableCell>
      )}
      {visibleCols.amount && (
        <TableCell className="type-numeric text-right font-semibold">
          {item.entryType === 'expense' ? '-' : '+'}
          {formatIdr(item.amountIdr)}
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions rowLabel={item.description} onDelete={onDelete} />
        </TableCell>
      )}
    </TableRow>
  )
}

export function CashflowView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'cashflow:manage')
  const canShifts = hasPermission(permissions, 'pos:shift')
  const cursor = useCursorStack()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<CashflowItem | null>(null)
  const query = useCashflowQuery({ cursor: cursor.currentCursor, limit: 50 })
  const openShiftsQuery = useShiftsQuery({ status: 'open', limit: 1 }, canManage && canShifts)
  const activeShiftId = openShiftsQuery.data?.items[0]?.id ?? null
  const mutations = useFinanceMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Uang Masuk & Keluar"
        description="Pantau penjualan kasir, belanja stok, operasional, dan pemasukan lain di satu tempat."
        actions={
          (canManage || canShifts) && (
            <>
              {canManage && (
                <PageHeaderButton onClick={() => setOpen(true)}>Catat Uang</PageHeaderButton>
              )}
              {canShifts && (
                <PageHeaderLink href={routes.SHIFTS} variant="outline">
                  Riwayat Shift
                </PageHeaderLink>
              )}
            </>
          )
        }
      />

      <CashflowSummaryStrip />

      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="cashflow-search"
        searchPlaceholder="Cari keterangan atau kategori…"
        matchesSearch={matchesCashflowSearch}
        filters={CASHFLOW_FILTERS}
        sortOptions={CASHFLOW_SORTS}
        defaultSortBy="occurredAt"
        defaultSortDir="desc"
        columns={CASHFLOW_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada catatan uang masuk atau keluar"
        emptyDescription="Catat belanja bahan, listrik, gaji, atau pemasukan lain."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Keterangan</TableHead>
            {visibleCols.type && <TableHead>Jenis</TableHead>}
            {visibleCols.occurredAt && <TableHead>Waktu</TableHead>}
            {visibleCols.amount && <TableHead className="text-right">Nominal</TableHead>}
            {canManage && (
              <TableHead className="w-28 text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        )}
        renderRow={(item, visibleCols) => (
          <CashflowTableRow
            item={item}
            visibleCols={visibleCols}
            canManage={canManage}
            onDelete={() => setDeleting(item)}
          />
        )}
      />

      <CashflowFormSheet
        open={open}
        onOpenChange={setOpen}
        activeShiftId={activeShiftId}
        pending={mutations.addCashflow.isPending}
        onSave={async (p) => {
          await mutations.addCashflow.mutateAsync(p)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan catatan ke Sampah?"
        description="Catatan dapat dikembalikan selama 30 hari."
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeCashflow.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeCashflow.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
