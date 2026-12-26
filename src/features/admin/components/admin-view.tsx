'use client'

import { Panel } from '@/components/ui/panel'
import { useState } from 'react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader } from '@/components/layout/page-header'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { BUSINESS_TYPES, WORKSPACE_STATUSES, type WorkspaceStatus } from '@/shared/enums'
import {
  BUSINESS_TYPE_LABELS,
  formatBusinessType,
  formatDateId,
  formatNumberId,
  WORKSPACE_STATUS_LABELS
} from '@/shared/format'
import {
  useAdminStatusMutation,
  useAdminSummaryQuery,
  useAdminWorkspacesQuery
} from '../hooks/use-admin'
import type { AdminPlatformSummary, AdminWorkspaceItem } from '../types'
import { AdminStatusDialog } from './admin-status-dialog'
import { AdminWorkspaceDetailSheet } from './admin-workspace-detail-sheet'

const ADMIN_FILTERS: readonly OwnerTableFilterDef<AdminWorkspaceItem>[] = [
  {
    key: 'status',
    label: 'Filter Status Toko',
    options: WORKSPACE_STATUSES.map((s) => ({ value: s, label: WORKSPACE_STATUS_LABELS[s] })),
    matches: (row, selected) => selected.includes(row.status)
  },
  {
    key: 'businessType',
    label: 'Filter Jenis Usaha',
    options: BUSINESS_TYPES.map((t) => ({ value: t, label: BUSINESS_TYPE_LABELS[t] })),
    matches: (row, selected) => selected.includes(row.businessType)
  }
]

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
  { id: 'businessType', label: 'Jenis Usaha' },
  { id: 'ownerEmail', label: 'Pemilik' },
  { id: 'counts', label: 'Produk / Transaksi' },
  { id: 'status', label: 'Status' },
  { id: 'createdAt', label: 'Terdaftar' }
]

const matchesWorkspaceSearch = (row: AdminWorkspaceItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  row.slug.toLowerCase().includes(q) ||
  row.ownerEmail.toLowerCase().includes(q)

function AdminSummaryBand({ summary }: { summary: AdminPlatformSummary }) {
  return (
    <Panel
      variant="muted"
      aria-label="Ringkasan platform"
      className="grid grid-cols-1 divide-y divide-border overflow-hidden sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0"
    >
      <div className="flex flex-col gap-1 p-5">
        <span className="text-sm font-medium text-muted-foreground">Toko aktif</span>
        <span className="type-heading type-numeric text-foreground">
          {formatNumberId(summary.workspaces.totalActiveCount)}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatNumberId(summary.workspaces.suspendedCount)} nonaktif
        </span>
      </div>
      <div className="flex flex-col gap-1 p-5">
        <span className="text-sm font-medium text-muted-foreground">Pengguna aktif</span>
        <span className="type-heading type-numeric text-foreground">
          {formatNumberId(summary.users.activeCount)}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatNumberId(summary.users.deletedCount)} terhapus
        </span>
      </div>
      <div className="flex flex-col gap-1 p-5">
        <span className="text-sm font-medium text-muted-foreground">Transaksi POS</span>
        <span className="type-heading type-numeric text-foreground">
          {formatNumberId(summary.operations.posTransactionsCount)}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatNumberId(summary.operations.posVoidedCount)} dibatalkan
        </span>
      </div>
      <div className="flex flex-col gap-1 p-5">
        <span className="text-sm font-medium text-muted-foreground">Pemeriksaan asisten</span>
        <span className="type-heading type-numeric text-foreground">
          {formatNumberId(summary.ai.totalRunsCount)}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatNumberId(summary.operations.activeProductsCount)} produk aktif
        </span>
      </div>
    </Panel>
  )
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
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{item.name}</span>
          <TableCodeChip>{item.slug}</TableCodeChip>
        </div>
      </TableCell>
      {visibleCols.businessType && (
        <TableCell>
          <Badge variant="secondary">
            {formatBusinessType(item.businessType, item.businessTypeLabel)}
          </Badge>
        </TableCell>
      )}
      {visibleCols.ownerEmail && (
        <TableCell className="type-mono text-xs text-muted-foreground">{item.ownerEmail}</TableCell>
      )}
      {visibleCols.counts && (
        <TableCell className="type-numeric text-right text-sm">
          {formatNumberId(item.productsCount)} brg · {formatNumberId(item.transactionsCount)} trx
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

export function AdminView() {
  const meQuery = useAuthMeQuery(true)
  const isSuperAdmin = meQuery.data?.user.role === 'super_admin'
  const cursor = useCursorStack()
  const summaryQuery = useAdminSummaryQuery(isSuperAdmin)
  const workspacesQuery = useAdminWorkspacesQuery(
    { cursor: cursor.currentCursor, limit: 50 },
    isSuperAdmin
  )
  const statusMutation = useAdminStatusMutation()
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [statusTarget, setStatusTarget] = useState<{
    workspace: AdminWorkspaceItem
    nextStatus: WorkspaceStatus
  } | null>(null)

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!isSuperAdmin) {
    return (
      <DataEmptyState
        title="Akses terbatas"
        description="Halaman Panel Platform hanya tersedia untuk akun pengelola super admin."
      />
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Panel Platform"
        description="Pantau kesehatan operasional seluruh toko dan kelola status ruang kerja."
      />

      {summaryQuery.isPending ? (
        <DataLoadingState rows={2} />
      ) : summaryQuery.isError ? (
        <DataErrorState onRetry={() => void summaryQuery.refetch()} />
      ) : (
        <AdminSummaryBand summary={summaryQuery.data} />
      )}

      <OwnerDataTable
        rows={workspacesQuery.data?.items ?? []}
        getRowId={(item) => item.id}
        searchName="admin-workspace-search"
        searchPlaceholder="Cari nama toko, slug, atau email pemilik…"
        matchesSearch={matchesWorkspaceSearch}
        filters={ADMIN_FILTERS}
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
        emptyTitle="Belum ada toko terdaftar"
        emptyDescription="Toko yang mendaftar akan tampil di daftar ini."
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
            {visibleCols.businessType && <TableHead>Jenis Usaha</TableHead>}
            {visibleCols.ownerEmail && <TableHead>Pemilik</TableHead>}
            {visibleCols.counts && <TableHead className="text-right">Produk / Transaksi</TableHead>}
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
            payload: { status: values.status, suspendedReason: values.suspendedReason }
          })
        }}
      />
    </div>
  )
}
