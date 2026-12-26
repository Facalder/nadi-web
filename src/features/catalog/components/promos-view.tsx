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
import { useCursorStack, useUrlParamState } from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import { useCatalogBatchMutations, useCatalogMutations, usePromosQuery } from '../hooks/use-catalog'
import type { PromoItem } from '../types'
import {
  matchesPromoSearch,
  PROMO_COLUMNS,
  PROMO_FILTERS,
  PROMO_SORTS,
  PromoModals,
  PromoTableRow,
  renderPromoHeader
} from './promos-table-parts'

function usePromosViewState() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const [scope, setScope] = useUrlParamState<string>('scope', 'active')
  const archived = scope === 'archived'
  const cursor = useCursorStack()
  const query = usePromosQuery({ archived, cursor: cursor.currentCursor, limit: 50 })
  const mutations = useCatalogMutations()
  const { batchPromos } = useCatalogBatchMutations()
  const items = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const selection = useTableSelection(useMemo(() => items.map((i) => i.id), [items]))
  const selectedNames = useMemo(
    () => items.filter((i) => selection.isSelected(i.id)).map((i) => i.name),
    [items, selection]
  )
  const handleBatchArchive = async () => {
    const ids = [...selection.selectedIds]
    const res = await batchPromos.mutateAsync({ action: archived ? 'unarchive' : 'archive', ids })
    selection.clear()
    notifyBatchActionResult(
      res,
      archived
        ? `${res.processedCount} promo dipulihkan ke daftar aktif.`
        : `${res.processedCount} promo diarsipkan.`,
      {
        label: 'Urungkan',
        onClick: () =>
          void batchPromos.mutateAsync({ action: archived ? 'archive' : 'unarchive', ids })
      }
    )
  }
  return {
    canManage: hasPermission(permissions, 'promos:manage'),
    canProducts: hasPermission(permissions, 'products:read'),
    setScope,
    archived,
    cursor,
    query,
    mutations,
    batchPromos,
    items,
    selection,
    selectedNames,
    handleBatchArchive
  }
}

function PromosTable({
  s,
  onEdit,
  onDelete,
  onBatchEdit,
  onBatchDelete
}: {
  s: ReturnType<typeof usePromosViewState>
  onEdit: (item: PromoItem) => void
  onDelete: (item: PromoItem) => void
  onBatchEdit: () => void
  onBatchDelete: () => void
}) {
  return (
    <OwnerDataTable
      rows={s.items}
      getRowId={(item) => item.id}
      searchName="promo-search"
      searchPlaceholder="Cari nama atau kode promo…"
      matchesSearch={matchesPromoSearch}
      filters={PROMO_FILTERS}
      sortOptions={PROMO_SORTS}
      defaultSortBy="startsAt"
      defaultSortDir="desc"
      columns={PROMO_COLUMNS}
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
            pending={s.batchPromos.isPending}
            archived={s.archived}
            onClear={s.selection.clear}
            onBatchUpdate={onBatchEdit}
            onBatchArchive={() => void s.handleBatchArchive()}
            onBatchDelete={onBatchDelete}
          />
        )
      }
      emptyTitle={s.archived ? 'Belum ada promo di arsip' : 'Belum ada promo'}
      emptyDescription={
        s.archived
          ? 'Promo yang diarsipkan akan tampil di sini.'
          : 'Tambahkan kode promo persen atau potongan Rupiah.'
      }
      serverPagination={{
        hasPrevious: s.cursor.hasPrevious,
        hasMore: s.query.data?.hasMore ?? false,
        isLoading: s.query.isFetching,
        onPrevious: s.cursor.goPrevious,
        onNext: () => s.cursor.goNext(s.query.data?.nextCursor ?? null)
      }}
      renderHeader={(cols) => renderPromoHeader(cols, s.canManage)}
      renderRow={(item, visibleCols) => (
        <PromoTableRow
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

export function PromosView() {
  const routes = useDashboardRoutes()
  const s = usePromosViewState()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<PromoItem | null>(null)
  const [deleting, setDeleting] = useState<PromoItem | null>(null)
  const [batchEditOpen, setBatchEditOpen] = useState(false)
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Promo"
        description="Atur potongan harga untuk menarik pembeli."
        actions={
          (s.canManage || s.canProducts) && (
            <>
              {s.canManage && (
                <PageHeaderButton
                  onClick={() => {
                    setEditing(null)
                    setOpen(true)
                  }}
                >
                  Buat Promo
                </PageHeaderButton>
              )}
              {s.canProducts && (
                <PageHeaderLink href={routes.PRODUCTS} variant="outline">
                  Menu &amp; Stok
                </PageHeaderLink>
              )}
            </>
          )
        }
      />
      <PromosTable
        s={s}
        onEdit={(item) => {
          setEditing(item)
          setOpen(true)
        }}
        onDelete={setDeleting}
        onBatchEdit={() => setBatchEditOpen(true)}
        onBatchDelete={() => setBatchDeleteOpen(true)}
      />
      <PromoModals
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
        onClear={s.selection.clear}
        mutations={s.mutations}
        batchPromos={s.batchPromos}
      />
    </div>
  )
}
