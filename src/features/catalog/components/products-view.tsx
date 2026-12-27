'use client'

import { useMemo, useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { notifyBatchActionResult, useTableSelection } from '@/components/layout/table-batch-bar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthMeQuery } from '@/features/auth'
import {
  updateUrlSearchParams,
  useCursorStack,
  useDebouncedValue,
  useUrlParamState,
  useUrlSearchValue
} from '@/hooks/use-table-state'
import type { ProductItemType } from '@/shared/enums'
import { hasPermission } from '@/shared/permissions'
import {
  useCatalogBatchMutations,
  useCatalogMutations,
  useProductsQuery
} from '../hooks/use-catalog'
import type { ProductItem } from '../types'
import type { ProductRowAction } from './product-dialogs'
import { ALL_CATEGORIES, ProductModals } from './products-table-parts'
import { ProductsTableSection } from './products-table-section'

const PRODUCT_TABS = ['menu', 'bahan'] as const
type ProductTab = (typeof PRODUCT_TABS)[number]

function useProductsViewState() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const [tab] = useUrlParamState<ProductTab>('tipe', 'menu', PRODUCT_TABS)
  const itemType: ProductItemType = tab === 'bahan' ? 'raw_material' : 'finished_good'
  const noun = itemType === 'raw_material' ? 'bahan' : 'menu'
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
    itemType,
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
  const switchTab = (next: ProductTab) => {
    if (next === tab) return
    updateUrlSearchParams({ tipe: next === 'menu' ? null : next, category: null, page: null })
    cursor.reset()
    selection.clear()
  }
  const handleBatchArchive = async () => {
    const ids = [...selection.selectedIds]
    const res = await batchProducts.mutateAsync({ action: archived ? 'unarchive' : 'archive', ids })
    selection.clear()
    notifyBatchActionResult(
      res,
      archived
        ? `${res.processedCount} ${noun} dipulihkan ke daftar aktif.`
        : `${res.processedCount} ${noun} diarsipkan.`,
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
    tab,
    itemType,
    switchTab,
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

export function ProductsView() {
  const routes = useDashboardRoutes()
  const s = useProductsViewState()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductItem | null>(null)
  const [action, setAction] = useState<ProductRowAction | null>(null)
  const [batchEditOpen, setBatchEditOpen] = useState(false)
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false)
  const isRaw = s.itemType === 'raw_material'

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Menu & Stok"
        description={
          isRaw
            ? 'Kelola stok bahan baku dan harga modal untuk resep.'
            : 'Pantau harga jual dan stok menu yang siap dijual.'
        }
        actions={
          <>
            {s.canManage && (
              <PageHeaderButton
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                {isRaw ? 'Tambah Bahan' : 'Tambah Menu'}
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
      <Tabs
        value={s.tab}
        onValueChange={(next) => s.switchTab(next === 'bahan' ? 'bahan' : 'menu')}
        className="gap-4"
      >
        <TabsList aria-label="Jenis daftar">
          <TabsTrigger value="menu">Menu Jual</TabsTrigger>
          <TabsTrigger value="bahan">Bahan Baku</TabsTrigger>
        </TabsList>
        <TabsContent value={s.tab}>
          <ProductsTableSection
            itemType={s.itemType}
            canManage={s.canManage}
            search={s.search}
            onSearchChange={s.setSearch}
            category={s.category}
            onCategoryChange={s.setCategory}
            archived={s.archived}
            onArchivedChange={(next) => {
              s.setScope(next ? 'archived' : 'active')
              s.cursor.reset()
              s.selection.clear()
            }}
            isFiltered={s.isFiltered}
            items={s.items}
            selection={s.selection}
            query={s.query}
            mutations={s.mutations}
            batchProducts={s.batchProducts}
            onBatchArchive={s.handleBatchArchive}
            cursor={s.cursor}
            onEdit={(item) => {
              setEditing(item)
              setFormOpen(true)
            }}
            onAction={setAction}
            onBatchEdit={() => setBatchEditOpen(true)}
            onBatchDelete={() => setBatchDeleteOpen(true)}
          />
        </TabsContent>
      </Tabs>
      <ProductModals
        itemType={s.itemType}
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
