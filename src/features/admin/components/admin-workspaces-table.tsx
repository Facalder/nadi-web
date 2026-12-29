'use client'

import { useState } from 'react'
import { WarningIcon } from '@phosphor-icons/react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useCursorStack, useDebouncedValue, useUrlSearchValue } from '@/hooks/use-table-state'
import type { WorkspaceStatus } from '@/shared/enums'
import {
  formatBusinessType,
  formatDateId,
  formatNumberId,
  WORKSPACE_STATUS_LABELS
} from '@/shared/format'
import { useAdminStatusMutation, useAdminWorkspacesQuery } from '../hooks/use-admin'
import type { AdminWorkspaceItem } from '../types'
import { AdminStatusDialog } from './admin-status-dialog'
import { AdminWorkspaceFilterFields, useAdminWorkspaceFilterState } from './admin-workspace-filters'
import { AdminWorkspaceDetailSheet } from './admin-workspace-detail-sheet'

const ADMIN_SORTS: readonly OwnerTableSortDef<AdminWorkspaceItem>[] = [
  {
    value: 'createdAt',
    label: 'Terbaru',
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt)
  },
  { value: 'name', label: 'Nama Toko', compare: (a, b) => a.name.localeCompare(b.name) },
  {
    value: 'transactionsCount',
    label: 'Transaksi',
    compare: (a, b) => a.transactionsCount - b.transactionsCount
  }
]

const ADMIN_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'ownerEmail', label: 'Pemilik' },
  { id: 'counts', label: 'Menu & Transaksi' },
  { id: 'status', label: 'Status' },
  { id: 'createdAt', label: 'Terdaftar' }
]

const matchesWorkspaceSearch = (row: AdminWorkspaceItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  row.slug.toLowerCase().includes(q) ||
  row.ownerEmail.toLowerCase().includes(q)

function formatStuckSummary(item: AdminWorkspaceItem): string | null {
  const flags: string[] = []
  if (item.stuckIndicators.emptyCatalogOverThreeDays) flags.push('Katalog kosong >3 hari')
  if (item.stuckIndicators.highVoidRatio) flags.push('Rasio batal tinggi')
  return flags.length > 0 ? flags.join(' · ') : null
}

function AdminWorkspaceRow({
  item,
  visibleCols,
  onInspect,
  onToggleStatus
}: {
  item: AdminWorkspaceItem
  visibleCols: Record<string, boolean>
  onInspect: () => void
  onToggleStatus: (nextStatus: WorkspaceStatus) => void
}) {
  const nextStatus: WorkspaceStatus = item.status === 'suspended' ? 'active' : 'suspended'
  const stuckLabel = formatStuckSummary(item)

  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{item.name}</span>
          <span className="text-xs text-muted-foreground">
            {formatBusinessType(item.businessType, item.businessTypeLabel)} · {item.slug}
          </span>
          {stuckLabel && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              <WarningIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{stuckLabel}</span>
            </span>
          )}
        </div>
      </TableCell>
      {visibleCols.ownerEmail && (
        <TableCell className="text-sm text-muted-foreground">{item.ownerEmail}</TableCell>
      )}
      {visibleCols.counts && (
        <TableCell className="type-numeric text-right text-sm text-muted-foreground">
          {formatNumberId(item.productsCount)} menu · {formatNumberId(item.transactionsCount)} trx
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={item.status === 'suspended' ? 'danger' : 'active'}
            label={WORKSPACE_STATUS_LABELS[item.status]}
          />
        </TableCell>
      )}
      {visibleCols.createdAt && (
        <TableCell className="text-sm text-muted-foreground">
          {formatDateId(item.createdAt)}
        </TableCell>
      )}
      <TableCell className="text-right">
        <TableRowActions
          rowLabel={item.name}
          moreActions={[
            { label: 'Lihat Detail', onSelect: onInspect },
            {
              label: nextStatus === 'suspended' ? 'Nonaktifkan Toko' : 'Aktifkan Toko',
              onSelect: () => onToggleStatus(nextStatus)
            }
          ]}
        />
      </TableCell>
    </TableRow>
  )
}

export function AdminWorkspacesTable({ enabled }: { enabled: boolean }) {
  const cursor = useCursorStack()
  const [search, setSearch] = useUrlSearchValue()
  const debouncedSearch = useDebouncedValue(search, 250)
  const filters = useAdminWorkspaceFilterState(cursor.reset)

  const workspacesQuery = useAdminWorkspacesQuery(
    {
      q: debouncedSearch.trim() || undefined,
      status: filters.statusFilter === 'all' ? undefined : filters.statusFilter,
      businessType: filters.businessTypeFilter === 'all' ? undefined : filters.businessTypeFilter,
      stuck: filters.stuckFilter === 'all' ? undefined : filters.stuckFilter,
      cursor: cursor.currentCursor,
      limit: 50
    },
    enabled
  )
  const statusMutation = useAdminStatusMutation()
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [statusTarget, setStatusTarget] = useState<{
    workspace: AdminWorkspaceItem
    nextStatus: WorkspaceStatus
  } | null>(null)

  return (
    <>
      <OwnerDataTable
        rows={workspacesQuery.data?.items ?? []}
        getRowId={(item) => item.id}
        searchName="admin-workspace-search"
        searchPlaceholder="Cari nama toko, slug, atau email pemilik…"
        searchValue={search}
        onSearchValueChange={(next) => {
          setSearch(next)
          cursor.reset()
        }}
        matchesSearch={matchesWorkspaceSearch}
        extraFilterContent={
          <AdminWorkspaceFilterFields
            statusFilter={filters.statusFilter}
            businessTypeFilter={filters.businessTypeFilter}
            stuckFilter={filters.stuckFilter}
            onChange={filters.updateFilterParams}
          />
        }
        extraActiveFilterCount={filters.activeFilterCount}
        onResetExtraFilters={() =>
          filters.updateFilterParams({ status: 'all', businessType: 'all', stuck: 'all' })
        }
        sortOptions={ADMIN_SORTS}
        defaultSortBy="createdAt"
        defaultSortDir="desc"
        columns={ADMIN_COLUMNS}
        hasActionsColumn
        isLoading={workspacesQuery.isPending}
        isError={workspacesQuery.isError}
        onRetry={() => void workspacesQuery.refetch()}
        isRefreshing={workspacesQuery.isFetching && !workspacesQuery.isPending}
        onRefresh={() => void workspacesQuery.refetch()}
        emptyTitle="Tidak ada toko yang cocok"
        emptyDescription="Ubah pencarian atau filter, atau tunggu toko baru mendaftar."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: workspacesQuery.data?.hasMore ?? false,
          isLoading: workspacesQuery.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(workspacesQuery.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Toko</TableHead>
            {visibleCols.ownerEmail && <TableHead>Pemilik</TableHead>}
            {visibleCols.counts && (
              <TableHead className="text-right">Menu &amp; Transaksi</TableHead>
            )}
            {visibleCols.status && <TableHead>Status</TableHead>}
            {visibleCols.createdAt && <TableHead>Terdaftar</TableHead>}
            <TableHead className="w-24 text-right">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        )}
        renderRow={(item, visibleCols) => (
          <AdminWorkspaceRow
            item={item}
            visibleCols={visibleCols}
            onInspect={() => setInspectId(item.id)}
            onToggleStatus={(nextStatus) => setStatusTarget({ workspace: item, nextStatus })}
          />
        )}
      />

      <AdminWorkspaceDetailSheet workspaceId={inspectId} onClose={() => setInspectId(null)} />
      <AdminStatusDialog
        target={statusTarget}
        pending={statusMutation.isPending}
        onOpenChange={(next) => {
          if (!next) setStatusTarget(null)
        }}
        onSubmit={async (values) => {
          await statusMutation.mutateAsync({
            workspaceId: values.workspaceId,
            payload: {
              status: values.status,
              suspendedReason: values.suspendedReason,
              ...(values.currentPassword ? { currentPassword: values.currentPassword } : {})
            }
          })
        }}
      />
    </>
  )
}
