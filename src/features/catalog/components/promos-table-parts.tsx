'use client'

import type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { getPublicEnv } from '@/shared/env'
import {
  BatchDeleteConfirmDialog,
  notifyBatchActionResult
} from '@/components/layout/table-batch-bar'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { formatDateId, formatIdr } from '@/shared/format'
import type { useCatalogBatchMutations, useCatalogMutations } from '../hooks/use-catalog'
import type { PromoItem } from '../types'
import { PromoBatchSheet } from './catalog-batch-sheets'
import { PromoFormSheet } from './promo-form-sheet'

export const PROMO_FILTERS: readonly OwnerTableFilterDef<PromoItem>[] = [
  {
    key: 'promoType',
    label: 'Filter Jenis Promo',
    options: [
      { value: 'percentage', label: 'Persen (%)' },
      { value: 'fixed_amount', label: 'Potongan Rupiah' }
    ],
    matches: (row, selected) => selected.includes(row.promoType)
  },
  {
    key: 'status',
    label: 'Filter Status',
    options: [
      { value: 'active', label: 'Aktif' },
      { value: 'inactive', label: 'Nonaktif' }
    ],
    matches: (row, selected) => selected.includes(row.isActive ? 'active' : 'inactive')
  }
]

export const PROMO_SORTS: readonly OwnerTableSortDef<PromoItem>[] = [
  { value: 'name', label: 'Nama Promo', compare: (a, b) => a.name.localeCompare(b.name) },
  {
    value: 'discount',
    label: 'Besar Potongan',
    compare: (a, b) => a.discountValue - b.discountValue
  },
  {
    value: 'startsAt',
    label: 'Tanggal Mulai',
    compare: (a, b) => a.startsAt.localeCompare(b.startsAt)
  }
]

export const PROMO_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'discount', label: 'Potongan' },
  { id: 'period', label: 'Masa Berlaku' },
  { id: 'status', label: 'Status' }
]

export const matchesPromoSearch = (row: PromoItem, q: string) =>
  row.name.toLowerCase().includes(q) || row.code.toLowerCase().includes(q)

export function PromoTableRow(props: {
  item: PromoItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { item, visibleCols, canManage } = props
  return (
    <TableRow onRowClick={canManage ? props.onEdit : undefined}>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground">{item.name}</span>
          <TableCodeChip>{item.code}</TableCodeChip>
        </div>
      </TableCell>
      {visibleCols.discount && (
        <TableCell className="type-numeric font-medium">
          {item.promoType === 'percentage'
            ? `${item.discountValue}%`
            : formatIdr(item.discountValue)}
        </TableCell>
      )}
      {visibleCols.period && (
        <TableCell className="text-sm text-muted-foreground">
          {formatDateId(item.startsAt)} s.d. {formatDateId(item.endsAt)}
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={item.isActive ? 'active' : 'muted'}
            label={item.isActive ? 'Aktif' : 'Nonaktif'}
          />
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions rowLabel={item.name} onEdit={props.onEdit} onDelete={props.onDelete} />
        </TableCell>
      )}
    </TableRow>
  )
}

export function renderPromoHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Promo</TableHead>
      {visibleCols.discount && <TableHead>Potongan</TableHead>}
      {visibleCols.period && <TableHead>Masa Berlaku</TableHead>}
      {visibleCols.status && <TableHead>Status</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}

export function PromoModals(props: {
  open: boolean
  setOpen: (v: boolean) => void
  editing: PromoItem | null
  deleting: PromoItem | null
  setDeleting: (v: PromoItem | null) => void
  batchEditOpen: boolean
  setBatchEditOpen: (v: boolean) => void
  batchDeleteOpen: boolean
  setBatchDeleteOpen: (v: boolean) => void
  selectedIds: string[]
  selectedNames: string[]
  onClear: () => void
  mutations: ReturnType<typeof useCatalogMutations>
  batchPromos: ReturnType<typeof useCatalogBatchMutations>['batchPromos']
}) {
  return (
    <>
      <PromoFormSheet
        open={props.open}
        onOpenChange={props.setOpen}
        editing={props.editing}
        pending={props.mutations.savePromo.isPending}
        onSave={async (payload) => {
          await props.mutations.savePromo.mutateAsync({ id: props.editing?.id, payload })
        }}
      />
      <PromoBatchSheet
        open={props.batchEditOpen}
        onOpenChange={props.setBatchEditOpen}
        selectedCount={props.selectedIds.length}
        pending={props.batchPromos.isPending}
        onSubmit={async (patch) => {
          const res = await props.batchPromos.mutateAsync({
            action: 'update',
            ids: props.selectedIds,
            patch
          })
          props.onClear()
          notifyBatchActionResult(res, `${res.processedCount} promo diperbarui.`)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(props.deleting)}
        onOpenChange={(n) => {
          if (!n) props.setDeleting(null)
        }}
        title="Pindahkan promo ke Sampah?"
        description={`Promo dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={props.mutations.removePromo.isPending}
        onConfirm={() => {
          if (!props.deleting) return
          props.mutations.removePromo.mutate(props.deleting.id, {
            onSuccess: () => props.setDeleting(null)
          })
        }}
      />
      <BatchDeleteConfirmDialog
        open={props.batchDeleteOpen}
        onOpenChange={props.setBatchDeleteOpen}
        entityLabel="promo"
        selectedNames={props.selectedNames}
        pending={props.batchPromos.isPending}
        onConfirm={() => {
          void props.batchPromos
            .mutateAsync({ action: 'delete', ids: props.selectedIds })
            .then((res) => {
              props.setBatchDeleteOpen(false)
              props.onClear()
              notifyBatchActionResult(res, `${res.processedCount} promo dipindahkan ke Sampah.`)
            })
        }}
      />
    </>
  )
}
