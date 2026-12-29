'use client'

import { useMemo } from 'react'
import { OwnerDataTable } from '@/components/layout/owner-data-table'
import {
  ArchiveScopeTabs,
  TableBatchBar,
  type useTableSelection
} from '@/components/layout/table-batch-bar'
import { Button } from '@/components/ui/button'
import type { ProductItemType } from '@/shared/enums'
import type {
  useCatalogBatchMutations,
  useCatalogMutations,
  useProductsQuery
} from '../hooks/use-catalog'
import type { ProductItem } from '../types'
import type { ProductRowAction } from './product-dialogs'
import {
  ALL_CATEGORIES,
  getProductColumns,
  getProductSorts,
  matchesProductSearch,
  PRODUCT_FILTERS,
  ProductCategoryFilter,
  ProductRow,
  renderProductHeader
} from './products-table-parts'

function getProductEmptyCopy(archived: boolean, isFiltered: boolean, itemType: ProductItemType) {
  const isRaw = itemType === 'raw_material'
  const noun = isRaw ? 'bahan' : 'menu'
  if (archived) {
    return {
      title: `Belum ada ${noun} di arsip`,
      desc: `${isRaw ? 'Bahan' : 'Menu'} yang diarsipkan akan tampil di sini.`
    }
  }
  if (isFiltered) {
    return {
      title: `Tidak ada ${noun} di kategori ini`,
      desc: 'Pilih kategori lain atau tampilkan semua kategori.'
    }
  }
  return isRaw
    ? {
        title: 'Belum ada bahan baku',
        desc: 'Tambahkan bahan baku untuk melacak stok dan menyusun resep menu.'
      }
    : {
        title: 'Belum ada menu',
        desc: 'Tambahkan menu pertamamu atau isi cepat dengan daftar contoh.'
      }
}

type ProductsTableSectionProps = {
  itemType: ProductItemType
  canManage: boolean
  workspaceBusiness?: {
    businessType: string
    businessTypeLabel: string | null
    workspaceName: string
  }
  search: string
  onSearchChange: (next: string) => void
  category: string
  onCategoryChange: (next: string) => void
  archived: boolean
  onArchivedChange: (archived: boolean) => void
  isFiltered: boolean
  items: ProductItem[]
  selection: ReturnType<typeof useTableSelection>
  query: ReturnType<typeof useProductsQuery>
  mutations: ReturnType<typeof useCatalogMutations>
  batchProducts: ReturnType<typeof useCatalogBatchMutations>['batchProducts']
  onBatchArchive: () => Promise<void>
  cursor: {
    hasPrevious: boolean
    goPrevious: () => void
    goNext: (nextCursor: string | null) => void
    reset: () => void
  }
  onEdit: (item: ProductItem) => void
  onAction: (action: ProductRowAction) => void
  onBatchEdit: () => void
  onBatchDelete: () => void
  onAddNew: () => void
}

export function ProductsTableSection(props: ProductsTableSectionProps) {
  const empty = getProductEmptyCopy(props.archived, props.isFiltered, props.itemType)
  const columns = useMemo(() => getProductColumns(props.itemType), [props.itemType])
  const sorts = useMemo(() => getProductSorts(props.itemType), [props.itemType])
  return (
    <OwnerDataTable
      rows={props.items}
      getRowId={(item) => item.id}
      searchName="product-search"
      searchPlaceholder="Cari nama, kode, atau kategori…"
      searchValue={props.search}
      onSearchValueChange={(next) => {
        props.onSearchChange(next)
        props.cursor.reset()
      }}
      matchesSearch={matchesProductSearch}
      filters={PRODUCT_FILTERS}
      sortOptions={sorts}
      defaultSortBy="name"
      defaultSortDir="asc"
      columns={columns}
      hasActionsColumn={props.canManage}
      selection={props.selection}
      isLoading={props.query.isPending}
      isError={props.query.isError}
      onRetry={() => void props.query.refetch()}
      isRefreshing={props.query.isFetching && !props.query.isPending}
      onRefresh={() => void props.query.refetch()}
      toolbarActions={
        <ArchiveScopeTabs archived={props.archived} onChange={props.onArchivedChange} />
      }
      extraFilterContent={
        <ProductCategoryFilter
          itemType={props.itemType}
          value={props.category}
          onChange={(next) => {
            props.onCategoryChange(next)
            props.cursor.reset()
          }}
        />
      }
      extraActiveFilterCount={props.isFiltered ? 1 : 0}
      onResetExtraFilters={() => {
        props.onCategoryChange(ALL_CATEGORIES)
        props.cursor.reset()
      }}
      selectionBar={
        props.canManage && (
          <TableBatchBar
            selectedCount={props.selection.selectedCount}
            pending={props.batchProducts.isPending}
            archived={props.archived}
            onClear={props.selection.clear}
            onBatchUpdate={props.onBatchEdit}
            onBatchArchive={() => void props.onBatchArchive()}
            onBatchDelete={props.onBatchDelete}
          />
        )
      }
      emptyTitle={empty.title}
      emptyDescription={empty.desc}
      emptyAction={
        props.canManage && !props.isFiltered && !props.archived ? (
          props.itemType === 'finished_good' ? (
            <Button
              type="button"
              variant="outline"
              disabled={props.mutations.seedStarter.isPending}
              onClick={() => props.mutations.seedStarter.mutate(props.workspaceBusiness)}
            >
              {props.mutations.seedStarter.isPending
                ? 'Menyusun contoh…'
                : 'Isi contoh menu & bahan'}
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={props.onAddNew}>
              Tambah Bahan
            </Button>
          )
        ) : undefined
      }
      serverPagination={{
        hasPrevious: props.cursor.hasPrevious,
        hasMore: props.query.data?.hasMore ?? false,
        isLoading: props.query.isFetching,
        onPrevious: props.cursor.goPrevious,
        onNext: () => props.cursor.goNext(props.query.data?.nextCursor ?? null)
      }}
      renderHeader={(cols) => renderProductHeader(props.itemType, cols, props.canManage)}
      renderRow={(item, visibleCols) => (
        <ProductRow
          item={item}
          itemType={props.itemType}
          visibleCols={visibleCols}
          canManage={props.canManage}
          onEdit={() => props.onEdit(item)}
          onDelete={() => props.onAction({ kind: 'delete', item })}
          onAdjust={() => props.onAction({ kind: 'adjust', item })}
          onHistory={() => props.onAction({ kind: 'history', item })}
        />
      )}
    />
  )
}
