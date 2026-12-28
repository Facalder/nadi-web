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
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import type { ProductItemType } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import type { useCatalogBatchMutations, useCatalogMutations } from '../hooks/use-catalog'
import { useCategoriesQuery } from '../hooks/use-categories'
import type { ProductItem } from '../types'
import { ProductBatchSheet } from './product-batch-sheet'
import { ProductDialogs, type ProductRowAction } from './product-dialogs'

export const ALL_CATEGORIES = '__all__'

export function ProductCategoryFilter({
  itemType,
  value,
  onChange
}: {
  itemType: ProductItemType
  value: string
  onChange: (next: string) => void
}) {
  const query = useCategoriesQuery(itemType)
  const names = new Set((query.data ?? []).map((item) => item.name))
  if (value !== ALL_CATEGORIES) names.add(value)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">Kategori</span>
      <RadioGroup
        aria-label="Filter kategori"
        value={value}
        onValueChange={(next) => typeof next === 'string' && onChange(next)}
        className="max-h-44 gap-1.5 overflow-y-auto pr-1"
      >
        <Label className="cursor-pointer py-0.5 text-sm font-normal">
          <RadioGroupItem value={ALL_CATEGORIES} />
          <span>Semua kategori</span>
        </Label>
        {[...names].map((name) => (
          <Label key={name} className="cursor-pointer py-0.5 text-sm font-normal">
            <RadioGroupItem value={name} />
            <span className="truncate">{name}</span>
          </Label>
        ))}
      </RadioGroup>
    </div>
  )
}

export const PRODUCT_FILTERS: readonly OwnerTableFilterDef<ProductItem>[] = [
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

export function getProductSorts(
  itemType: ProductItemType
): readonly OwnerTableSortDef<ProductItem>[] {
  const isRaw = itemType === 'raw_material'
  return [
    { value: 'name', label: 'Nama', compare: (a, b) => a.name.localeCompare(b.name) },
    {
      value: 'price',
      label: isRaw ? 'Harga Modal' : 'Harga Jual',
      compare: (a, b) =>
        isRaw ? (a.costPriceIdr ?? 0) - (b.costPriceIdr ?? 0) : a.sellPriceIdr - b.sellPriceIdr
    },
    { value: 'stock', label: 'Stok', compare: (a, b) => a.availableQty - b.availableQty },
    {
      value: 'category',
      label: 'Kategori',
      compare: (a, b) => a.category.localeCompare(b.category)
    }
  ]
}

export function getProductColumns(itemType: ProductItemType): readonly OwnerTableColumnDef[] {
  return [
    { id: 'price', label: itemType === 'raw_material' ? 'Harga Modal' : 'Harga Jual' },
    { id: 'stock', label: 'Stok' },
    { id: 'status', label: 'Status' }
  ]
}

export const matchesProductSearch = (row: ProductItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  row.category.toLowerCase().includes(q) ||
  (row.sku ?? '').toLowerCase().includes(q)

export function ProductRow(props: {
  item: ProductItem
  itemType: ProductItemType
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
  onAdjust: () => void
  onHistory: () => void
}) {
  const { item, itemType, visibleCols, canManage } = props
  const isRaw = itemType === 'raw_material'
  const hasRecipe = item.ingredients.length > 0
  const isLow = item.availableQty <= item.minStockThreshold
  const priceLabel = isRaw
    ? item.costPriceIdr !== null
      ? formatIdr(item.costPriceIdr)
      : '-'
    : formatIdr(item.sellPriceIdr)
  return (
    <TableRow onRowClick={canManage ? props.onEdit : undefined}>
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
      {visibleCols.price && (
        <TableCell className="type-numeric text-right font-medium">{priceLabel}</TableCell>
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

export function renderProductHeader(
  itemType: ProductItemType,
  visibleCols: Record<string, boolean>,
  canManage: boolean
) {
  const isRaw = itemType === 'raw_material'
  return (
    <TableRow>
      <TableHead>{isRaw ? 'Bahan' : 'Menu'}</TableHead>
      {visibleCols.price && (
        <TableHead className="text-right">{isRaw ? 'Harga Modal' : 'Harga Jual'}</TableHead>
      )}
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
  itemType: ProductItemType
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
  const noun = props.itemType === 'raw_material' ? 'bahan' : 'menu'
  return (
    <>
      <ProductDialogs
        formOpen={props.formOpen}
        setFormOpen={props.setFormOpen}
        editing={props.editing}
        defaultItemType={props.itemType}
        action={props.action}
        onActionClose={props.onActionClose}
        mutations={props.mutations}
      />
      <ProductBatchSheet
        open={props.batchEditOpen}
        onOpenChange={props.setBatchEditOpen}
        itemType={props.itemType}
        selectedCount={props.selectedIds.length}
        pending={props.batchProducts.isPending}
        onSubmit={async (patch) => {
          const res = await props.batchProducts.mutateAsync({
            action: 'update',
            ids: props.selectedIds,
            patch
          })
          props.onClear()
          notifyBatchActionResult(res, `${res.processedCount} ${noun} diperbarui.`)
        }}
      />
      <BatchDeleteConfirmDialog
        open={props.batchDeleteOpen}
        onOpenChange={props.setBatchDeleteOpen}
        entityLabel={noun}
        selectedNames={props.selectedNames}
        pending={props.batchProducts.isPending}
        onConfirm={() => {
          void props.batchProducts
            .mutateAsync({ action: 'delete', ids: props.selectedIds })
            .then((res) => {
              props.setBatchDeleteOpen(false)
              props.onClear()
              notifyBatchActionResult(res, `${res.processedCount} ${noun} dipindahkan ke Sampah.`)
            })
        }}
      />
    </>
  )
}
