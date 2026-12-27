'use client'

import { useMemo, useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { OwnerDataTable } from '@/components/layout/owner-data-table'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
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
import { useCustomerMutations, useCustomersQuery } from '../hooks/use-customers'
import type { CustomerItem } from '../types'
import {
  CUSTOMER_COLUMNS,
  CUSTOMER_FILTERS,
  CUSTOMER_SORTS,
  CustomerModals,
  CustomerTableRow,
  matchesCustomerSearch,
  renderCustomerHeader
} from './customers-table-parts'

function useCustomersViewState() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const [search, setSearch] = useUrlSearchValue()
  const debounced = useDebouncedValue(search, 250)
  const [scope, setScope] = useUrlParamState<string>('scope', 'active')
  const archived = scope === 'archived'
  const cursor = useCursorStack()
  const query = useCustomersQuery({
    q: debounced || undefined,
    archived,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCustomerMutations()
  const items = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const selection = useTableSelection(useMemo(() => items.map((i) => i.id), [items]))
  const selectedNames = useMemo(
    () => items.filter((i) => selection.isSelected(i.id)).map((i) => i.fullName),
    [items, selection]
  )
  const handleBatchArchive = async () => {
    const ids = [...selection.selectedIds]
    const res = await mutations.batchCustomers.mutateAsync({
      action: archived ? 'unarchive' : 'archive',
      ids
    })
    selection.clear()
    notifyBatchActionResult(
      res,
      archived
        ? `${res.processedCount} pelanggan dipulihkan ke daftar aktif.`
        : `${res.processedCount} pelanggan diarsipkan.`,
      {
        label: 'Urungkan',
        onClick: () =>
          void mutations.batchCustomers.mutateAsync({
            action: archived ? 'archive' : 'unarchive',
            ids
          })
      }
    )
  }
  return {
    canManage: hasPermission(permissions, 'customers:manage'),
    canPromos: hasPermission(permissions, 'promos:read'),
    search,
    setSearch,
    setScope,
    archived,
    cursor,
    query,
    mutations,
    items,
    selection,
    selectedNames,
    handleBatchArchive
  }
}

function CustomersTable({
  s,
  onEdit,
  onDelete,
  onBatchEdit,
  onBatchDelete
}: {
  s: ReturnType<typeof useCustomersViewState>
  onEdit: (item: CustomerItem) => void
  onDelete: (item: CustomerItem) => void
  onBatchEdit: () => void
  onBatchDelete: () => void
}) {
  return (
    <OwnerDataTable
      rows={s.items}
      getRowId={(item) => item.id}
      searchName="customer-search"
      searchPlaceholder="Cari nama, telepon, atau kode pelanggan…"
      searchValue={s.search}
      onSearchValueChange={(v) => {
        s.setSearch(v)
        s.cursor.reset()
      }}
      matchesSearch={matchesCustomerSearch}
      filters={CUSTOMER_FILTERS}
      sortOptions={CUSTOMER_SORTS}
      defaultSortBy="totalSpentIdr"
      defaultSortDir="desc"
      columns={CUSTOMER_COLUMNS}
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
            pending={s.mutations.batchCustomers.isPending}
            archived={s.archived}
            onClear={s.selection.clear}
            onBatchUpdate={onBatchEdit}
            onBatchArchive={() => void s.handleBatchArchive()}
            onBatchDelete={onBatchDelete}
          />
        )
      }
      emptyTitle={s.archived ? 'Belum ada pelanggan di arsip' : 'Belum ada data pelanggan'}
      emptyDescription={
        s.archived
          ? 'Pelanggan yang diarsipkan akan tampil di sini.'
          : 'Catat pelanggan tetap agar riwayat belanjanya rapi.'
      }
      serverPagination={{
        hasPrevious: s.cursor.hasPrevious,
        hasMore: s.query.data?.hasMore ?? false,
        isLoading: s.query.isFetching,
        onPrevious: s.cursor.goPrevious,
        onNext: () => s.cursor.goNext(s.query.data?.nextCursor ?? null)
      }}
      renderHeader={(cols) => renderCustomerHeader(cols, s.canManage)}
      renderRow={(item, visibleCols) => (
        <CustomerTableRow
          item={item}
          visibleCols={visibleCols}
          canManage={s.canManage}
          onEdit={() => onEdit(item)}
          onDelete={() => onDelete(item)}
        />
      )}
    />
  )
}

export function CustomersView() {
  const routes = useDashboardRoutes()
  const s = useCustomersViewState()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CustomerItem | null>(null)
  const [deleting, setDeleting] = useState<CustomerItem | null>(null)
  const [batchEditOpen, setBatchEditOpen] = useState(false)
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pelanggan"
        description="Nama dan nomor pelanggan disamarkan saat dianalisis asisten."
        actions={
          (s.canManage || s.canPromos) && (
            <>
              {s.canManage && (
                <PageHeaderButton
                  onClick={() => {
                    setEditing(null)
                    setOpen(true)
                  }}
                >
                  Tambah Pelanggan
                </PageHeaderButton>
              )}
              {s.canPromos && (
                <PageHeaderLink href={routes.PROMOS} variant="outline">
                  Lihat Promo
                </PageHeaderLink>
              )}
            </>
          )
        }
      />
      <CustomersTable
        s={s}
        onEdit={(item) => {
          setEditing(item)
          setOpen(true)
        }}
        onDelete={setDeleting}
        onBatchEdit={() => setBatchEditOpen(true)}
        onBatchDelete={() => setBatchDeleteOpen(true)}
      />
      <CustomerModals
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
      />
    </div>
  )
}
