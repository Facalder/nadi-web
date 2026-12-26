'use client'

import { useMemo, useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { OwnerDataTable } from '@/components/layout/owner-data-table'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { useQuickActions } from '@/components/layout/quick-action-context'
import {
  ArchiveScopeTabs,
  notifyBatchActionResult,
  TableBatchBar,
  useTableSelection
} from '@/components/layout/table-batch-bar'
import { useAuthMeQuery } from '@/features/auth'
import {
  useCursorStack,
  useDebouncedValue,
  useUrlParamState,
  useUrlSearchValue
} from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import {
  useCatalogBatchMutations,
  useCatalogMutations,
  useSuppliersQuery
} from '../hooks/use-catalog'
import type { SupplierItem } from '../types'
import {
  matchesSupplierSearch,
  renderSupplierHeader,
  SUPPLIER_COLUMNS,
  SUPPLIER_FILTERS,
  SUPPLIER_SORTS,
  SupplierModals,
  SupplierTableRow
} from './suppliers-table-parts'

function useSuppliersViewState() {
  const meQuery = useAuthMeQuery(true)
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'suppliers:manage'
  )
  const [search, setSearch] = useUrlSearchValue()
  const debounced = useDebouncedValue(search, 250)
  const [scope, setScope] = useUrlParamState<string>('scope', 'active')
  const archived = scope === 'archived'
  const cursor = useCursorStack()
  const query = useSuppliersQuery({
    q: debounced || undefined,
    archived,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCatalogMutations()
  const { batchSuppliers } = useCatalogBatchMutations()
  const items = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const selection = useTableSelection(useMemo(() => items.map((i) => i.id), [items]))
  const selectedNames = useMemo(
    () => items.filter((i) => selection.isSelected(i.id)).map((i) => i.name),
    [items, selection]
  )
  const handleBatchArchive = async () => {
    const ids = [...selection.selectedIds]
    const res = await batchSuppliers.mutateAsync({
      action: archived ? 'unarchive' : 'archive',
      ids
    })
    selection.clear()
    notifyBatchActionResult(
      res,
      archived
        ? `${res.processedCount} pemasok dipulihkan ke daftar aktif.`
        : `${res.processedCount} pemasok diarsipkan.`,
      {
        label: 'Urungkan',
        onClick: () =>
          void batchSuppliers.mutateAsync({ action: archived ? 'archive' : 'unarchive', ids })
      }
    )
  }
  return {
    canManage,
    search,
    setSearch,
    setScope,
    archived,
    cursor,
    query,
    mutations,
    batchSuppliers,
    items,
    selection,
    selectedNames,
    handleBatchArchive
  }
}

function SuppliersTable({
  s,
  onEdit,
  onDelete,
  onCreateOrder,
  onBatchEdit,
  onBatchDelete
}: {
  s: ReturnType<typeof useSuppliersViewState>
  onEdit: (item: SupplierItem) => void
  onDelete: (item: SupplierItem) => void
  onCreateOrder: (supplierId: string) => void
  onBatchEdit: () => void
  onBatchDelete: () => void
}) {
  return (
    <OwnerDataTable
      rows={s.items}
      getRowId={(item) => item.id}
      searchName="supplier-search"
      searchPlaceholder="Cari nama pemasok atau nomor telepon…"
      searchValue={s.search}
      onSearchValueChange={(v) => {
        s.setSearch(v)
        s.cursor.reset()
      }}
      matchesSearch={matchesSupplierSearch}
      filters={SUPPLIER_FILTERS}
      sortOptions={SUPPLIER_SORTS}
      defaultSortBy="name"
      defaultSortDir="asc"
      columns={SUPPLIER_COLUMNS}
      hasActionsColumn={s.canManage}
      selection={s.selection}
      isLoading={s.query.isPending}
      isError={s.query.isError}
      onRetry={() => void s.query.refetch()}
      isRefreshing={s.query.isFetching && !s.query.isPending}
      onRefresh={() => void s.query.refetch()}
      toolbarActions={
        <ArchiveScopeTabs
          archived={s.archived}
          onChange={(next) => {
            s.setScope(next ? 'archived' : 'active')
            s.cursor.reset()
            s.selection.clear()
          }}
        />
      }
      selectionBar={
        s.canManage && (
          <TableBatchBar
            selectedCount={s.selection.selectedCount}
            pending={s.batchSuppliers.isPending}
            archived={s.archived}
            onClear={s.selection.clear}
            onBatchUpdate={onBatchEdit}
            onBatchArchive={() => void s.handleBatchArchive()}
            onBatchDelete={onBatchDelete}
          />
        )
      }
      emptyTitle={s.archived ? 'Belum ada pemasok di arsip' : 'Belum ada data pemasok'}
      emptyDescription={
        s.archived
          ? 'Pemasok yang diarsipkan akan tampil di sini.'
          : 'Catat toko atau distributor langgananmu.'
      }
      serverPagination={{
        hasPrevious: s.cursor.hasPrevious,
        hasMore: s.query.data?.hasMore ?? false,
        isLoading: s.query.isFetching,
        onPrevious: s.cursor.goPrevious,
        onNext: () => s.cursor.goNext(s.query.data?.nextCursor ?? null)
      }}
      renderHeader={(cols) => renderSupplierHeader(cols, s.canManage)}
      renderRow={(item, visibleCols) => (
        <SupplierTableRow
          item={item}
          visibleCols={visibleCols}
          canManage={s.canManage}
          onEdit={() => onEdit(item)}
          onDelete={() => onDelete(item)}
          onCreateOrder={() => onCreateOrder(item.id)}
        />
      )}
    />
  )
}

export function SuppliersView() {
  const routes = useDashboardRoutes()
  const { openQuickAction } = useQuickActions()
  const s = useSuppliersViewState()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<SupplierItem | null>(null)
  const [deleting, setDeleting] = useState<SupplierItem | null>(null)
  const [batchEditOpen, setBatchEditOpen] = useState(false)
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pemasok"
        description="Simpan kontak pemasok agar belanja stok lebih cepat."
        actions={
          <>
            {s.canManage && (
              <PageHeaderButton
                onClick={() => {
                  setEditing(null)
                  setOpen(true)
                }}
              >
                Tambah Pemasok
              </PageHeaderButton>
            )}
            <PageHeaderLink href={routes.PURCHASE_ORDERS} variant="outline">
              Belanja Stok
            </PageHeaderLink>
          </>
        }
      />
      <SuppliersTable
        s={s}
        onEdit={(item) => {
          setEditing(item)
          setOpen(true)
        }}
        onDelete={setDeleting}
        onCreateOrder={(supplierId) =>
          openQuickAction({ kind: 'purchase-order', prefill: { supplierId } })
        }
        onBatchEdit={() => setBatchEditOpen(true)}
        onBatchDelete={() => setBatchDeleteOpen(true)}
      />
      <SupplierModals
        open={open}
        setOpen={setOpen}
        editing={editing}
        deleting={deleting}
        setDeleting={setDeleting}
        batchEditOpen={batchEditOpen}
        setBatchEditOpen={setBatchEditOpen}
        batchDeleteOpen={batchDeleteOpen}
        setBatchDeleteOpen={setBatchDeleteOpen}
        selectedIds={s.selection.selectedIds}
        selectedNames={s.selectedNames}
        onClearSelection={s.selection.clear}
        mutations={s.mutations}
        batchSuppliers={s.batchSuppliers}
      />
    </div>
  )
}
