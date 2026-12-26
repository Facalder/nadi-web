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
import { Button } from '@/components/ui/button'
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
  useProductsQuery
} from '../hooks/use-catalog'
import type { ProductItem } from '../types'
import type { ProductRowAction } from './product-dialogs'
import {
  ALL_CATEGORIES,
  matchesProductSearch,
  PRODUCT_COLUMNS,
  PRODUCT_FILTERS,
  PRODUCT_SORTS,
  ProductCategoryFilter,
  ProductModals,
  ProductRow,
  renderProductHeader
} from './products-table-parts'

function getProductEmptyCopy(archived: boolean, isFiltered: boolean) {
  if (archived) {
    return { title: 'Belum ada menu di arsip', desc: 'Menu yang diarsipkan akan tampil di sini.' }
  }
  if (isFiltered) {
    return {
      title: 'Tidak ada menu di kategori ini',
      desc: 'Pilih kategori lain atau tampilkan semua kategori.'
    }
  }
  return {
    title: 'Belum ada menu atau bahan',
    desc: 'Tambahkan menu pertamamu atau isi cepat dengan daftar contoh.'
  }
}

function useProductsViewState() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const [search, setSearch] = useUrlSearchValue()
  const debouncedSearch = useDebouncedValue(search, 250)
  const [category, setCategory] = useUrlParamState<string>('category', ALL_CATEGORIES)
  const [scope, setScope] = useUrlParamState<string>('scope', 'active')
  const archived = scope === 'archived'
  const isFiltered = category !== ALL_CATEGORIES
  const cursor = useCursorStack()
  const query = useProductsQuery({
    q: debouncedSearch || undefined,
    category: isFiltered ? category : undefined,
    archived,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCatalogMutations()
  const { batchProducts } = useCatalogBatchMutations()
  const items = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const selection = useTableSelection(useMemo(() => items.map((item) => item.id), [items]))
  const selectedNames = useMemo(
    () => items.filter((item) => selection.isSelected(item.id)).map((item) => item.name),
    [items, selection]
  )
  const handleBatchArchive = async () => {
    const ids = [...selection.selectedIds]
    const res = await batchProducts.mutateAsync({ action: archived ? 'unarchive' : 'archive', ids })
    selection.clear()
    notifyBatchActionResult(
      res,
      archived
        ? `${res.processedCount} menu dipulihkan ke daftar aktif.`
        : `${res.processedCount} menu diarsipkan.`,
      {
        label: 'Urungkan',
        onClick: () =>
          void batchProducts.mutateAsync({ action: archived ? 'archive' : 'unarchive', ids })
      }
    )
  }
  return {
    canManage: hasPermission(permissions, 'products:manage'),
    canSuppliers: hasPermission(permissions, 'suppliers:read'),
    search,
    setSearch,
    category,
    setCategory,
    setScope,
    archived,
    isFiltered,
    cursor,
    query,
    mutations,
    batchProducts,
    items,
    selection,
    selectedNames,
    handleBatchArchive
  }
}

function ProductsTable({
  s,
  onEdit,
  onAction,
  onBatchEdit,
  onBatchDelete
}: {
  s: ReturnType<typeof useProductsViewState>
  onEdit: (item: ProductItem) => void
  onAction: (action: ProductRowAction) => void
  onBatchEdit: () => void
  onBatchDelete: () => void
}) {
  const empty = getProductEmptyCopy(s.archived, s.isFiltered)
  return (
    <OwnerDataTable
      rows={s.items}
      getRowId={(item) => item.id}
      searchName="product-search"
      searchPlaceholder="Cari nama, kode, atau kategori…"
      searchValue={s.search}
      onSearchValueChange={(next) => {
        s.setSearch(next)
        s.cursor.reset()
      }}
      matchesSearch={matchesProductSearch}
      filters={PRODUCT_FILTERS}
      sortOptions={PRODUCT_SORTS}
      defaultSortBy="name"
      defaultSortDir="asc"
      columns={PRODUCT_COLUMNS}
      hasActionsColumn={s.canManage}
      selection={s.selection}
      isLoading={s.query.isPending}
      isError={s.query.isError}
      onRetry={() => void s.query.refetch()}
      isRefreshing={s.query.isFetching && !s.query.isPending}
      onRefresh={() => void s.query.refetch()}
      toolbarActions={
        <div className="flex flex-wrap items-center gap-2">
          <ArchiveScopeTabs
            archived={s.archived}
            onChange={(next) => {
              s.setScope(next ? 'archived' : 'active')
              s.cursor.reset()
              s.selection.clear()
            }}
          />
          <ProductCategoryFilter
            value={s.category}
            onChange={(next) => {
              s.setCategory(next)
              s.cursor.reset()
            }}
          />
        </div>
      }
      selectionBar={
        s.canManage && (
          <TableBatchBar
            selectedCount={s.selection.selectedCount}
            pending={s.batchProducts.isPending}
            archived={s.archived}
            onClear={s.selection.clear}
            onBatchUpdate={onBatchEdit}
            onBatchArchive={() => void s.handleBatchArchive()}
            onBatchDelete={onBatchDelete}
          />
        )
      }
      emptyTitle={empty.title}
      emptyDescription={empty.desc}
      emptyAction={
        s.canManage &&
        !s.isFiltered &&
        !s.archived && (
          <Button
            type="button"
            variant="outline"
            disabled={s.mutations.seedStarter.isPending}
            onClick={() => s.mutations.seedStarter.mutate()}
          >
            {s.mutations.seedStarter.isPending ? 'Mengisi…' : 'Isi menu contoh'}
          </Button>
        )
      }
      serverPagination={{
        hasPrevious: s.cursor.hasPrevious,
        hasMore: s.query.data?.hasMore ?? false,
        isLoading: s.query.isFetching,
        onPrevious: s.cursor.goPrevious,
        onNext: () => s.cursor.goNext(s.query.data?.nextCursor ?? null)
      }}
      renderHeader={(cols) => renderProductHeader(cols, s.canManage)}
      renderRow={(item, visibleCols) => (
        <ProductRow
          item={item}
          visibleCols={visibleCols}
          canManage={s.canManage}
          onEdit={() => onEdit(item)}
          onDelete={() => onAction({ kind: 'delete', item })}
          onAdjust={() => onAction({ kind: 'adjust', item })}
          onHistory={() => onAction({ kind: 'history', item })}
        />
      )}
    />
  )
}

export function ProductsView() {
  const routes = useDashboardRoutes()
  const s = useProductsViewState()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductItem | null>(null)
  const [action, setAction] = useState<ProductRowAction | null>(null)
  const [batchEditOpen, setBatchEditOpen] = useState(false)
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Menu & Stok"
        description="Pantau harga jual dan stok yang mulai menipis."
        actions={
          <>
            {s.canManage && (
              <PageHeaderButton
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                Tambah Menu
              </PageHeaderButton>
            )}
            {s.canSuppliers && (
              <PageHeaderLink href={routes.PURCHASE_ORDERS} variant="outline">
                Belanja Stok
              </PageHeaderLink>
            )}
          </>
        }
      />
      <ProductsTable
        s={s}
        onEdit={(item) => {
          setEditing(item)
          setFormOpen(true)
        }}
        onAction={setAction}
        onBatchEdit={() => setBatchEditOpen(true)}
        onBatchDelete={() => setBatchDeleteOpen(true)}
      />
      <ProductModals
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        editing={editing}
        action={action}
        onActionClose={() => setAction(null)}
        batchEditOpen={batchEditOpen}
        setBatchEditOpen={setBatchEditOpen}
        batchDeleteOpen={batchDeleteOpen}
        setBatchDeleteOpen={setBatchDeleteOpen}
        selectedIds={s.selection.selectedIds}
        selectedNames={s.selectedNames}
        onClear={s.selection.clear}
        mutations={s.mutations}
        batchProducts={s.batchProducts}
      />
    </div>
  )
}
