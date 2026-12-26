'use client'

import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { OwnerDataTable } from '@/components/layout/owner-data-table'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useAuthMeQuery } from '@/features/auth'
import {
  useCursorStack,
  useDebouncedValue,
  useUrlParamState,
  useUrlSearchValue
} from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import { useCatalogMutations, useProductsQuery } from '../hooks/use-catalog'
import { useCategoriesQuery } from '../hooks/use-categories'
import type { ProductItem } from '../types'
import { ProductDialogs, type ProductRowAction } from './product-dialogs'
import {
  matchesProductSearch,
  PRODUCT_COLUMNS,
  PRODUCT_FILTERS,
  PRODUCT_SORTS,
  ProductRow,
  renderProductHeader
} from './products-table-parts'

const ALL_CATEGORIES = '__all__'

function CategoryFilter({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const query = useCategoriesQuery()
  const names = new Set((query.data ?? []).map((item) => item.name))
  if (value !== ALL_CATEGORIES) names.add(value)
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)}>
      <SelectTrigger aria-label="Filter kategori" className="w-44">
        <SelectValue>{value === ALL_CATEGORIES ? 'Semua kategori' : value}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={ALL_CATEGORIES}>Semua kategori</SelectItem>
          {[...names].map((name) => (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function ProductsHeader({
  canManage,
  canSuppliers,
  onAdd
}: {
  canManage: boolean
  canSuppliers: boolean
  onAdd: () => void
}) {
  const routes = useDashboardRoutes()
  return (
    <PageHeader
      title="Menu & Stok"
      description="Pantau harga jual dan stok yang mulai menipis."
      actions={
        <>
          {canManage && <PageHeaderButton onClick={onAdd}>Tambah Menu</PageHeaderButton>}
          {canSuppliers && (
            <PageHeaderLink href={routes.PURCHASE_ORDERS} variant="outline">
              Belanja Stok
            </PageHeaderLink>
          )}
        </>
      }
    />
  )
}

export function ProductsView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'products:manage')
  const canSuppliers = hasPermission(permissions, 'suppliers:read')
  const [search, setSearch] = useUrlSearchValue()
  const debouncedSearch = useDebouncedValue(search, 250)
  const [category, setCategory] = useUrlParamState<string>('category', ALL_CATEGORIES)
  const isFiltered = category !== ALL_CATEGORIES
  const cursor = useCursorStack()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductItem | null>(null)
  const [action, setAction] = useState<ProductRowAction | null>(null)
  const query = useProductsQuery({
    q: debouncedSearch || undefined,
    category: isFiltered ? category : undefined,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCatalogMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <ProductsHeader
        canManage={canManage}
        canSuppliers={canSuppliers}
        onAdd={() => {
          setEditing(null)
          setFormOpen(true)
        }}
      />
      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="product-search"
        searchPlaceholder="Cari nama, kode, atau kategori…"
        searchValue={search}
        onSearchValueChange={(next) => {
          setSearch(next)
          cursor.reset()
        }}
        matchesSearch={matchesProductSearch}
        filters={PRODUCT_FILTERS}
        sortOptions={PRODUCT_SORTS}
        defaultSortBy="name"
        defaultSortDir="asc"
        columns={PRODUCT_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        toolbarActions={
          <CategoryFilter
            value={category}
            onChange={(next) => {
              setCategory(next)
              cursor.reset()
            }}
          />
        }
        emptyTitle={isFiltered ? 'Tidak ada menu di kategori ini' : 'Belum ada menu atau bahan'}
        emptyDescription={
          isFiltered
            ? 'Pilih kategori lain atau tampilkan semua kategori.'
            : 'Tambahkan menu pertamamu atau isi cepat dengan daftar contoh.'
        }
        emptyAction={
          canManage &&
          !isFiltered && (
            <Button
              type="button"
              variant="outline"
              disabled={mutations.seedStarter.isPending}
              onClick={() => mutations.seedStarter.mutate()}
            >
              {mutations.seedStarter.isPending ? 'Mengisi…' : 'Isi menu contoh'}
            </Button>
          )
        }
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(cols) => renderProductHeader(cols, canManage)}
        renderRow={(item, visibleCols) => (
          <ProductRow
            item={item}
            visibleCols={visibleCols}
            canManage={canManage}
            onEdit={() => {
              setEditing(item)
              setFormOpen(true)
            }}
            onDelete={() => setAction({ kind: 'delete', item })}
            onAdjust={() => setAction({ kind: 'adjust', item })}
            onHistory={() => setAction({ kind: 'history', item })}
          />
        )}
      />
      <ProductDialogs
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        editing={editing}
        action={action}
        onActionClose={() => setAction(null)}
        mutations={mutations}
      />
    </div>
  )
}
