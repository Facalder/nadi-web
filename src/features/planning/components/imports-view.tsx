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
import { PageHeader, PageHeaderLink } from '@/components/layout/page-header'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { IMPORT_TYPES, type ImportType } from '@/shared/enums'
import { getPublicEnv } from '@/shared/env'
import { formatDateTimeId, IMPORT_STATUS_LABELS, IMPORT_TYPE_LABELS } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useImportsQuery, usePlanningMutations } from '../hooks/use-planning'
import type { ImportItem } from '../types'
import { ImportDetailSheet } from './import-detail-sheet'
import { ImportUploadCard } from './import-upload-card'

const IMPORT_FILTERS: readonly OwnerTableFilterDef<ImportItem>[] = [
  {
    key: 'importType',
    label: 'Filter Jenis Data',
    options: IMPORT_TYPES.map((t) => ({ value: t, label: IMPORT_TYPE_LABELS[t] })),
    matches: (row, selected) => selected.includes(row.importType)
  },
  {
    key: 'status',
    label: 'Filter Status',
    options: Object.entries(IMPORT_STATUS_LABELS).map(([value, label]) => ({ value, label })),
    matches: (row, selected) => selected.includes(row.status)
  }
]

const IMPORT_SORTS: readonly OwnerTableSortDef<ImportItem>[] = [
  { value: 'createdAt', label: 'Waktu', compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
  {
    value: 'filename',
    label: 'Nama Berkas',
    compare: (a, b) => a.originalFilename.localeCompare(b.originalFilename)
  },
  { value: 'totalRows', label: 'Jumlah Baris', compare: (a, b) => a.totalRows - b.totalRows }
]

const IMPORT_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'importType', label: 'Jenis' },
  { id: 'rows', label: 'Baris' },
  { id: 'status', label: 'Status' }
]

const matchesImportSearch = (row: ImportItem, q: string) =>
  row.originalFilename.toLowerCase().includes(q) ||
  IMPORT_TYPE_LABELS[row.importType].toLowerCase().includes(q)

function ImportTableRow({
  item,
  visibleCols,
  onInspect,
  onCommit,
  onDelete
}: {
  item: ImportItem
  visibleCols: Record<string, boolean>
  onInspect: () => void
  onCommit: () => void
  onDelete: () => void
}) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{item.originalFilename}</span>
          <span className="text-xs text-muted-foreground">{formatDateTimeId(item.createdAt)}</span>
        </div>
      </TableCell>
      {visibleCols.importType && (
        <TableCell>
          <Badge variant="secondary">{IMPORT_TYPE_LABELS[item.importType]}</Badge>
        </TableCell>
      )}
      {visibleCols.rows && (
        <TableCell className="type-numeric text-right">
          {item.importedRows}/{item.totalRows}
          {item.failedRows > 0 && (
            <span className="ml-1 text-xs text-destructive">({item.failedRows} salah)</span>
          )}
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={
              item.status === 'failed' ? 'danger' : item.status === 'committed' ? 'active' : 'info'
            }
            label={IMPORT_STATUS_LABELS[item.status]}
          />
        </TableCell>
      )}
      <TableCell className="text-right">
        <TableRowActions
          rowLabel={item.originalFilename}
          onDelete={onDelete}
          moreActions={[
            { label: 'Lihat Rincian', onSelect: onInspect },
            ...(item.status === 'validated'
              ? [{ label: 'Simpan ke Toko', onSelect: onCommit }]
              : [])
          ]}
        />
      </TableCell>
    </TableRow>
  )
}

export function ImportsView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canForecast = hasPermission(permissions, 'forecast:read')
  const canProducts = hasPermission(permissions, 'products:read')
  const apiBase = getPublicEnv().NEXT_PUBLIC_API_BASE_URL
  const [importType, setImportType] = useState<ImportType>('products')
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<ImportItem | null>(null)
  const cursor = useCursorStack()
  const query = useImportsQuery(cursor.currentCursor)
  const mutations = usePlanningMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Impor Data"
        description="Unggah berkas CSV atau Excel untuk diperiksa sebelum disimpan ke toko."
        actions={
          (canForecast || canProducts) && (
            <>
              {canForecast && (
                <PageHeaderLink href={routes.PLANNING}>Perkiraan Ramai</PageHeaderLink>
              )}
              {canProducts && (
                <PageHeaderLink href={routes.PRODUCTS} variant="outline">
                  Menu &amp; Stok
                </PageHeaderLink>
              )}
            </>
          )
        }
      />
      <ImportUploadCard
        apiBase={apiBase}
        importType={importType}
        onTypeChange={setImportType}
        uploading={mutations.uploadImport.isPending}
        onUpload={(file) => mutations.uploadImport.mutate({ file, importType })}
      />
      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="import-search"
        searchPlaceholder="Cari nama berkas atau jenis data…"
        matchesSearch={matchesImportSearch}
        filters={IMPORT_FILTERS}
        sortOptions={IMPORT_SORTS}
        defaultSortBy="createdAt"
        defaultSortDir="desc"
        columns={IMPORT_COLUMNS}
        hasActionsColumn
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada riwayat impor"
        emptyDescription="Berkas CSV yang kamu unggah akan diperiksa dulu sebelum disimpan."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Berkas</TableHead>
            {visibleCols.importType && <TableHead>Jenis</TableHead>}
            {visibleCols.rows && <TableHead className="text-right">Baris</TableHead>}
            {visibleCols.status && <TableHead>Status</TableHead>}
            <TableHead className="w-28 text-right">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        )}
        renderRow={(item, visibleCols) => (
          <ImportTableRow
            item={item}
            visibleCols={visibleCols}
            onInspect={() => setInspectId(item.id)}
            onCommit={() => mutations.commitImport.mutate(item.id)}
            onDelete={() => setDeleting(item)}
          />
        )}
      />
      <ImportDetailSheet
        importId={inspectId}
        committing={mutations.commitImport.isPending}
        onClose={() => setInspectId(null)}
        onCommit={(id) =>
          mutations.commitImport.mutate(id, { onSuccess: () => setInspectId(null) })
        }
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan riwayat impor ke Sampah?"
        description={`Catatan berkas ini dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeImport.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeImport.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
