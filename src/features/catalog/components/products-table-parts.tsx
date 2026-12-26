'use client'

import type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { ProductImage } from '@/components/layout/product-image'
import {
  BatchDeleteConfirmDialog,
  notifyBatchActionResult
} from '@/components/layout/table-batch-bar'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { PRODUCT_ITEM_TYPES } from '@/shared/enums'
import { formatIdr, PRODUCT_ITEM_TYPE_LABELS } from '@/shared/format'
import type { useCatalogBatchMutations, useCatalogMutations } from '../hooks/use-catalog'
import { useCategoriesQuery } from '../hooks/use-categories'
import type { ProductItem } from '../types'
import { ProductBatchSheet } from './product-batch-sheet'
import { ProductDialogs, type ProductRowAction } from './product-dialogs'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

export const ALL_CATEGORIES = '__all__'

export function ProductCategoryFilter({
  value,
  onChange
}: {
  value: string
  onChange: (next: string) => void
}) {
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

export const PRODUCT_FILTERS: readonly OwnerTableFilterDef<ProductItem>[] = [
  {
    key: 'itemType',
    label: 'Filter Jenis',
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
      const isLow = row.availableQty <= row.minStockThreshold
      const key = isLow ? 'low' : row.isActive ? 'active' : 'inactive'
      return selected.includes(key)
    }
  }
]

export const PRODUCT_SORTS: readonly OwnerTableSortDef<ProductItem>[] = [
  { value: 'name', label: 'Nama', compare: (a, b) => a.name.localeCompare(b.name) },
  { value: 'price', label: 'Harga Jual', compare: (a, b) => a.sellPriceIdr - b.sellPriceIdr },
  { value: 'stock', label: 'Stok', compare: (a, b) => a.availableQty - b.availableQty },
  {
    value: 'category',
    label: 'Kategori',
    compare: (a, b) => a.category.localeCompare(b.category)
  }
]

export const PRODUCT_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'itemType', label: 'Jenis' },
  { id: 'price', label: 'Harga Jual' },
  { id: 'stock', label: 'Stok' },
  { id: 'status', label: 'Status' }
]

export const matchesProductSearch = (row: ProductItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  row.category.toLowerCase().includes(q) ||
  (row.sku ?? '').toLowerCase().includes(q)

export function ProductRow(props: {
  item: ProductItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
  onAdjust: () => void
  onHistory: () => void
}) {
  const { item, visibleCols, canManage } = props
  const hasRecipe = item.ingredients.length > 0
  const isLow = item.availableQty <= item.minStockThreshold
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
            {item.availableQty} {item.unit}
          </span>
          {hasRecipe && <p className="text-xs text-muted-foreground">dari stok bahan</p>}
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
            moreActions={[
              ...(hasRecipe ? [] : [{ label: 'Ubah stok', onSelect: props.onAdjust }]),
              { label: 'Riwayat stok', onSelect: props.onHistory }
            ]}
          />
        </TableCell>
      )}
    </TableRow>
  )
}

export function renderProductHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Menu &amp; Bahan</TableHead>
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

export function ProductModals(props: {
  formOpen: boolean
  setFormOpen: (v: boolean) => void
  editing: ProductItem | null
  action: ProductRowAction | null
  onActionClose: () => void
  batchEditOpen: boolean
  setBatchEditOpen: (v: boolean) => void
  batchDeleteOpen: boolean
  setBatchDeleteOpen: (v: boolean) => void
  selectedIds: string[]
  selectedNames: string[]
  onClear: () => void
  mutations: ReturnType<typeof useCatalogMutations>
  batchProducts: ReturnType<typeof useCatalogBatchMutations>['batchProducts']
}) {
  return (
    <>
      <ProductDialogs
        formOpen={props.formOpen}
        setFormOpen={props.setFormOpen}
        editing={props.editing}
        action={props.action}
        onActionClose={props.onActionClose}
        mutations={props.mutations}
      />
      <ProductBatchSheet
        open={props.batchEditOpen}
        onOpenChange={props.setBatchEditOpen}
        selectedCount={props.selectedIds.length}
        pending={props.batchProducts.isPending}
        onSubmit={async (patch) => {
          const res = await props.batchProducts.mutateAsync({
            action: 'update',
            ids: props.selectedIds,
            patch
          })
          props.onClear()
          notifyBatchActionResult(res, `${res.processedCount} menu diperbarui.`)
        }}
      />
      <BatchDeleteConfirmDialog
        open={props.batchDeleteOpen}
        onOpenChange={props.setBatchDeleteOpen}
        entityLabel="menu"
        selectedNames={props.selectedNames}
        pending={props.batchProducts.isPending}
        onConfirm={() => {
          void props.batchProducts
            .mutateAsync({ action: 'delete', ids: props.selectedIds })
            .then((res) => {
              props.setBatchDeleteOpen(false)
              props.onClear()
              notifyBatchActionResult(res, `${res.processedCount} menu dipindahkan ke Sampah.`)
            })
        }}
      />
    </>
  )
}
