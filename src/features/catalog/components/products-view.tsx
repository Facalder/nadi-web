'use client'

import { useState } from 'react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { ProductImage } from '@/components/layout/product-image'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack, useDebouncedValue, useUrlSearchValue } from '@/hooks/use-table-state'
import { PRODUCT_ITEM_TYPES } from '@/shared/enums'
import { formatIdr, PRODUCT_ITEM_TYPE_LABELS } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'
import { useCatalogMutations, useProductsQuery } from '../hooks/use-catalog'
import type { ProductItem } from '../types'
import { ProductDialogs } from './product-dialogs'

const PRODUCT_FILTERS: readonly OwnerTableFilterDef<ProductItem>[] = [
  {
    key: 'itemType',
    label: 'Filter Jenis Barang',
    options: PRODUCT_ITEM_TYPES.map((t) => ({ value: t, label: PRODUCT_ITEM_TYPE_LABELS[t] })),
    matches: (row, selected) => selected.includes(row.itemType)
  },
  {
    key: 'status',
    label: 'Filter Status Stok',
    options: [
      { value: 'low', label: 'Stok tipis' },
      { value: 'active', label: 'Aktif' },
      { value: 'inactive', label: 'Nonaktif' }
    ],
    matches: (row, selected) => {
      const isLow = row.stockQty <= row.minStockThreshold
      const key = isLow ? 'low' : row.isActive ? 'active' : 'inactive'
      return selected.includes(key)
    }
  }
]

const PRODUCT_SORTS: readonly OwnerTableSortDef<ProductItem>[] = [
  { value: 'name', label: 'Nama Barang', compare: (a, b) => a.name.localeCompare(b.name) },
  { value: 'price', label: 'Harga Jual', compare: (a, b) => a.sellPriceIdr - b.sellPriceIdr },
  { value: 'stock', label: 'Stok', compare: (a, b) => a.stockQty - b.stockQty },
  {
    value: 'category',
    label: 'Kategori',
    compare: (a, b) => a.category.localeCompare(b.category)
  }
]

const PRODUCT_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'itemType', label: 'Jenis' },
  { id: 'price', label: 'Harga Jual' },
  { id: 'stock', label: 'Stok' },
  { id: 'status', label: 'Status' }
]

const matchesProductSearch = (row: ProductItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  row.category.toLowerCase().includes(q) ||
  (row.sku ?? '').toLowerCase().includes(q)

function ProductRow(props: {
  item: ProductItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
  onAdjust: () => void
}) {
  const { item, visibleCols, canManage } = props
  const isLow = item.stockQty <= item.minStockThreshold
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <ProductImage
            src={item.imageUrl}
            alt={item.name}
            sizes="40px"
            className="size-10 shrink-0 rounded-lg border border-border"
          />
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="truncate font-medium text-foreground">{item.name}</span>
              {item.sku && <TableCodeChip>{item.sku}</TableCodeChip>}
            </div>
            <span className="text-xs text-muted-foreground">{item.category}</span>
          </div>
        </div>
      </TableCell>
      {visibleCols.itemType && (
        <TableCell>
          <Badge variant="secondary">{PRODUCT_ITEM_TYPE_LABELS[item.itemType]}</Badge>
        </TableCell>
      )}
      {visibleCols.price && (
        <TableCell className="type-numeric text-right font-medium">
          {formatIdr(item.sellPriceIdr)}
        </TableCell>
      )}
      {visibleCols.stock && (
        <TableCell className="type-numeric text-right">
          <span className={isLow ? 'font-semibold text-destructive' : ''}>
            {item.stockQty} {item.unit}
          </span>
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={isLow ? 'danger' : item.isActive ? 'active' : 'muted'}
            label={isLow ? 'Stok tipis' : item.isActive ? 'Aktif' : 'Nonaktif'}
          />
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions
            rowLabel={item.name}
            onEdit={props.onEdit}
            onDelete={props.onDelete}
            moreActions={[{ label: 'Ubah stok', onSelect: props.onAdjust }]}
          />
        </TableCell>
      )}
    </TableRow>
  )
}

function renderProductHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Barang</TableHead>
      {visibleCols.itemType && <TableHead>Jenis</TableHead>}
      {visibleCols.price && <TableHead className="text-right">Harga Jual</TableHead>}
      {visibleCols.stock && <TableHead className="text-right">Stok</TableHead>}
      {visibleCols.status && <TableHead>Status</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}

export function ProductsView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'products:manage')
  const canSuppliers = hasPermission(permissions, 'suppliers:read')
  const [search, setSearch] = useUrlSearchValue()
  const debouncedSearch = useDebouncedValue(search, 250)
  const cursor = useCursorStack()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProductItem | null>(null)
  const [adjusting, setAdjusting] = useState<ProductItem | null>(null)
  const [deleting, setDeleting] = useState<ProductItem | null>(null)
  const query = useProductsQuery({
    q: debouncedSearch || undefined,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCatalogMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Barang & Stok"
        description="Pantau harga jual dan stok yang mulai menipis."
        actions={
          (canManage || canSuppliers) && (
            <>
              {canManage && (
                <PageHeaderButton
                  onClick={() => {
                    setEditing(null)
                    setFormOpen(true)
                  }}
                >
                  Tambah Barang
                </PageHeaderButton>
              )}
              {canSuppliers && (
                <PageHeaderLink href={ROUTES.PURCHASE_ORDERS} variant="outline">
                  Pesanan Stok
                </PageHeaderLink>
              )}
            </>
          )
        }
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
        emptyTitle="Belum ada barang"
        emptyDescription="Tambahkan barang jual pertamamu atau isi cepat dengan daftar contoh."
        emptyAction={
          canManage && (
            <Button
              type="button"
              variant="outline"
              disabled={mutations.seedStarter.isPending}
              onClick={() => mutations.seedStarter.mutate()}
            >
              {mutations.seedStarter.isPending ? 'Mengisi…' : 'Isi barang contoh'}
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
            onDelete={() => setDeleting(item)}
            onAdjust={() => setAdjusting(item)}
          />
        )}
      />
      <ProductDialogs
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        editing={editing}
        adjusting={adjusting}
        setAdjusting={setAdjusting}
        deleting={deleting}
        setDeleting={setDeleting}
        mutations={mutations}
      />
    </div>
  )
}
