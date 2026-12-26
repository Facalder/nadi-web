'use client'

import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack, useDebouncedValue, useUrlSearchValue } from '@/hooks/use-table-state'
import { CUSTOMER_SEGMENTS } from '@/shared/enums'
import { CUSTOMER_SEGMENT_LABELS, formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { formatRelativeVisitId } from '@/shared/phone'
import { useCustomerMutations, useCustomersQuery } from '../hooks/use-customers'
import type { CustomerItem } from '../types'
import { CustomerFormSheet } from './customer-form-sheet'

const CUSTOMER_FILTERS: readonly OwnerTableFilterDef<CustomerItem>[] = [
  {
    key: 'segmentTag',
    label: 'Filter Kelompok Pelanggan',
    options: CUSTOMER_SEGMENTS.map((s) => ({ value: s, label: CUSTOMER_SEGMENT_LABELS[s] })),
    matches: (row, selected) => selected.includes(row.segmentTag)
  }
]

const CUSTOMER_SORTS: readonly OwnerTableSortDef<CustomerItem>[] = [
  { value: 'fullName', label: 'Nama', compare: (a, b) => a.fullName.localeCompare(b.fullName) },
  {
    value: 'totalOrdersCount',
    label: 'Kunjungan',
    compare: (a, b) => a.totalOrdersCount - b.totalOrdersCount
  },
  {
    value: 'totalSpentIdr',
    label: 'Total Belanja',
    compare: (a, b) => a.totalSpentIdr - b.totalSpentIdr
  }
]

const CUSTOMER_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'segment', label: 'Kelompok' },
  { id: 'visits', label: 'Kunjungan' },
  { id: 'spent', label: 'Total Belanja' }
]

const matchesCustomerSearch = (row: CustomerItem, q: string) =>
  row.fullName.toLowerCase().includes(q) ||
  (row.phone ?? '').toLowerCase().includes(q) ||
  (row.email ?? '').toLowerCase().includes(q) ||
  row.maskCode.toLowerCase().includes(q)

function CustomerTableRow({
  item,
  visibleCols,
  canManage,
  onEdit,
  onDelete
}: {
  item: CustomerItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{item.fullName}</span>
            <TableCodeChip>{item.maskCode}</TableCodeChip>
            {!item.phone && (
              <Badge variant="outline" className="text-xs">
                Belum ada WA
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {item.phone ?? item.email ?? 'Lengkapi nomor WA saat pelanggan berkunjung'} ·{' '}
            {formatRelativeVisitId(item.lastTransactionAt)}
          </span>
        </div>
      </TableCell>
      {visibleCols.segment && (
        <TableCell>
          <Badge variant="secondary">{CUSTOMER_SEGMENT_LABELS[item.segmentTag]}</Badge>
        </TableCell>
      )}
      {visibleCols.visits && (
        <TableCell className="type-numeric text-right">{item.totalOrdersCount}x</TableCell>
      )}
      {visibleCols.spent && (
        <TableCell className="type-numeric text-right font-medium">
          {formatIdr(item.totalSpentIdr)}
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions rowLabel={item.fullName} onEdit={onEdit} onDelete={onDelete} />
        </TableCell>
      )}
    </TableRow>
  )
}

function renderCustomerHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Pelanggan</TableHead>
      {visibleCols.segment && <TableHead>Kelompok</TableHead>}
      {visibleCols.visits && <TableHead className="text-right">Kunjungan</TableHead>}
      {visibleCols.spent && <TableHead className="text-right">Total Belanja</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}

function CustomersHeaderActions({
  canManage,
  canPromos,
  onCreate
}: {
  canManage: boolean
  canPromos: boolean
  onCreate: () => void
}) {
  const routes = useDashboardRoutes()
  if (!canManage && !canPromos) return null
  return (
    <>
      {canManage && <PageHeaderButton onClick={onCreate}>Tambah Pelanggan</PageHeaderButton>}
      {canPromos && (
        <PageHeaderLink href={routes.PROMOS} variant="outline">
          Lihat Promo
        </PageHeaderLink>
      )}
    </>
  )
}

export function CustomersView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'customers:manage')
  const canPromos = hasPermission(permissions, 'promos:read')
  const [search, setSearch] = useUrlSearchValue()
  const debounced = useDebouncedValue(search, 250)
  const cursor = useCursorStack()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CustomerItem | null>(null)
  const [deleting, setDeleting] = useState<CustomerItem | null>(null)
  const query = useCustomersQuery({
    q: debounced || undefined,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCustomerMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pelanggan"
        description="Nama dan nomor pelanggan disamarkan saat dianalisis asisten."
        actions={
          <CustomersHeaderActions
            canManage={canManage}
            canPromos={canPromos}
            onCreate={() => {
              setEditing(null)
              setOpen(true)
            }}
          />
        }
      />

      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="customer-search"
        searchPlaceholder="Cari nama, telepon, atau kode pelanggan…"
        searchValue={search}
        onSearchValueChange={(v) => {
          setSearch(v)
          cursor.reset()
        }}
        matchesSearch={matchesCustomerSearch}
        filters={CUSTOMER_FILTERS}
        sortOptions={CUSTOMER_SORTS}
        defaultSortBy="totalSpentIdr"
        defaultSortDir="desc"
        columns={CUSTOMER_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada data pelanggan"
        emptyDescription="Catat pelanggan tetap agar riwayat belanjanya rapi."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(cols) => renderCustomerHeader(cols, canManage)}
        renderRow={(item, visibleCols) => (
          <CustomerTableRow
            item={item}
            visibleCols={visibleCols}
            canManage={canManage}
            onEdit={() => {
              setEditing(item)
              setOpen(true)
            }}
            onDelete={() => setDeleting(item)}
          />
        )}
      />

      <CustomerFormSheet
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        pending={mutations.saveCustomer.isPending}
        onSave={async (payload) => {
          await mutations.saveCustomer.mutateAsync({ id: editing?.id, payload })
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan pelanggan ke Sampah?"
        description="Data pelanggan dapat dikembalikan selama 30 hari."
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeCustomer.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeCustomer.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
