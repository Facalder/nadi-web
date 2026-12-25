'use client'

import { useState } from 'react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { PageHeaderButton } from '@/components/layout/page-header'
import {
  AccessDeniedState,
  ConfirmActionDialog,
  DataLoadingState
} from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import type { TrashEntityType } from '@/shared/enums'
import { formatDateId, TRASH_ENTITY_LABELS } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useSettingsMutations, useTrashQuery } from '../hooks/use-settings'
import type { TrashEntry } from '../types'

const TRASH_FILTERS: readonly OwnerTableFilterDef<TrashEntry>[] = [
  {
    key: 'entityType',
    label: 'Filter Jenis Data',
    options: Object.entries(TRASH_ENTITY_LABELS).map(([value, label]) => ({ value, label })),
    matches: (row, selected) => selected.includes(row.entityType)
  }
]

const TRASH_SORTS: readonly OwnerTableSortDef<TrashEntry>[] = [
  {
    value: 'deletedAt',
    label: 'Dihapus Pada',
    compare: (a, b) => a.deletedAt.localeCompare(b.deletedAt)
  },
  {
    value: 'displayName',
    label: 'Nama Data',
    compare: (a, b) => a.displayName.localeCompare(b.displayName)
  },
  {
    value: 'purgeAfter',
    label: 'Batas Simpan',
    compare: (a, b) => a.purgeAfter.localeCompare(b.purgeAfter)
  }
]

const TRASH_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'entityType', label: 'Jenis' },
  { id: 'deletedAt', label: 'Dihapus Pada' },
  { id: 'purgeAfter', label: 'Batas Simpan' }
]

const matchesTrashSearch = (row: TrashEntry, q: string) => {
  const label = TRASH_ENTITY_LABELS[row.entityType as TrashEntityType] ?? row.entityType
  return row.displayName.toLowerCase().includes(q) || label.toLowerCase().includes(q)
}

function TrashTableRow({
  entry,
  visibleCols,
  onRestore,
  onPurge
}: {
  entry: TrashEntry
  visibleCols: Record<string, boolean>
  onRestore: () => void
  onPurge: () => void
}) {
  return (
    <TableRow>
      <TableCell className="font-medium text-foreground">{entry.displayName}</TableCell>
      {visibleCols.entityType && (
        <TableCell>
          <Badge variant="secondary">
            {TRASH_ENTITY_LABELS[entry.entityType as TrashEntityType] ?? entry.entityType}
          </Badge>
        </TableCell>
      )}
      {visibleCols.deletedAt && (
        <TableCell className="text-sm text-muted-foreground">
          {formatDateId(entry.deletedAt)}
        </TableCell>
      )}
      {visibleCols.purgeAfter && (
        <TableCell className="text-sm text-muted-foreground">
          {formatDateId(entry.purgeAfter)}
        </TableCell>
      )}
      <TableCell className="text-right">
        <TableRowActions
          rowLabel={entry.displayName}
          onDelete={onPurge}
          moreActions={[{ label: 'Kembalikan', onSelect: onRestore }]}
        />
      </TableCell>
    </TableRow>
  )
}

function TrashConfirmDialogs(props: {
  purgeTarget: TrashEntry | null
  setPurgeTarget: (t: TrashEntry | null) => void
  confirmExpired: boolean
  setConfirmExpired: (v: boolean) => void
  purgePending: boolean
  expiredPending: boolean
  onConfirmPurge: () => void
  onConfirmExpired: () => void
}) {
  return (
    <>
      <ConfirmActionDialog
        open={Boolean(props.purgeTarget)}
        onOpenChange={(next) => {
          if (!next) props.setPurgeTarget(null)
        }}
        title="Hapus permanen data ini?"
        description={
          props.purgeTarget
            ? `${props.purgeTarget.displayName} akan dihapus selamanya dan tidak bisa dikembalikan lagi.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        destructive
        pending={props.purgePending}
        onConfirm={props.onConfirmPurge}
      />
      <ConfirmActionDialog
        open={props.confirmExpired}
        onOpenChange={props.setConfirmExpired}
        title="Bersihkan seluruh data kedaluwarsa?"
        description="Semua data di Tempat Sampah yang melewati masa simpan 30 hari akan dihapus permanen."
        confirmLabel="Ya, Bersihkan"
        destructive
        pending={props.expiredPending}
        onConfirm={props.onConfirmExpired}
      />
    </>
  )
}

export function TrashView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'trash:manage')
  const cursor = useCursorStack()
  const [purgeTarget, setPurgeTarget] = useState<TrashEntry | null>(null)
  const [confirmExpired, setConfirmExpired] = useState(false)
  const query = useTrashQuery({ cursor: cursor.currentCursor, limit: 50 }, canManage)
  const mutations = useSettingsMutations()
  const items = query.data?.items ?? []

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!canManage) return <AccessDeniedState />

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">Tempat Sampah</h2>
          <p className="text-sm text-muted-foreground">
            Data yang dihapus disimpan sementara selama 30 hari dan bisa dikembalikan satu klik.
          </p>
        </div>
        <PageHeaderButton
          variant="outline"
          disabled={mutations.purgeExpired.isPending}
          onClick={() => setConfirmExpired(true)}
        >
          {mutations.purgeExpired.isPending ? 'Membersihkan…' : 'Bersihkan Kedaluwarsa'}
        </PageHeaderButton>
      </div>

      <OwnerDataTable
        rows={items}
        getRowId={(entry) => entry.id}
        searchName="trash-search"
        searchPlaceholder="Cari nama atau jenis data…"
        matchesSearch={matchesTrashSearch}
        filters={TRASH_FILTERS}
        sortOptions={TRASH_SORTS}
        defaultSortBy="deletedAt"
        defaultSortDir="desc"
        columns={TRASH_COLUMNS}
        hasActionsColumn
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Tempat Sampah kosong"
        emptyDescription="Tidak ada data yang sedang menunggu untuk dipulihkan atau dibersihkan."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Data</TableHead>
            {visibleCols.entityType && <TableHead>Jenis</TableHead>}
            {visibleCols.deletedAt && <TableHead>Dihapus Pada</TableHead>}
            {visibleCols.purgeAfter && <TableHead>Batas Simpan</TableHead>}
            <TableHead className="w-28 text-right">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        )}
        renderRow={(entry, visibleCols) => (
          <TrashTableRow
            entry={entry}
            visibleCols={visibleCols}
            onRestore={() => mutations.restoreTrash.mutate(entry.id)}
            onPurge={() => setPurgeTarget(entry)}
          />
        )}
      />

      <TrashConfirmDialogs
        purgeTarget={purgeTarget}
        setPurgeTarget={setPurgeTarget}
        confirmExpired={confirmExpired}
        setConfirmExpired={setConfirmExpired}
        purgePending={mutations.purgeTrash.isPending}
        expiredPending={mutations.purgeExpired.isPending}
        onConfirmPurge={() => {
          if (!purgeTarget) return
          mutations.purgeTrash.mutate(purgeTarget.id, { onSuccess: () => setPurgeTarget(null) })
        }}
        onConfirmExpired={() => {
          mutations.purgeExpired.mutate(undefined, { onSuccess: () => setConfirmExpired(false) })
        }}
      />
    </div>
  )
}
