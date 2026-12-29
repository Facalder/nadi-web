'use client'

import type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { getPublicEnv } from '@/shared/env'
import {
  BatchDeleteConfirmDialog,
  notifyBatchActionResult
} from '@/components/layout/table-batch-bar'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import type { useCatalogBatchMutations, useCatalogMutations } from '../hooks/use-catalog'
import type { SupplierItem } from '../types'
import { SupplierBatchSheet } from './catalog-batch-sheets'
import { SupplierFormSheet } from './supplier-form-sheet'

export const SUPPLIER_FILTERS: readonly OwnerTableFilterDef<SupplierItem>[] = [
  {
    key: 'leadTime',
    label: 'Filter Lama Kirim',
    options: [
      { value: 'fast', label: 'Cepat (1–2 hari)' },
      { value: 'normal', label: 'Normal (3–5 hari)' },
      { value: 'slow', label: 'Lama (>5 hari)' }
    ],
    matches: (row, selected) => {
      const bucket = row.leadTimeDays <= 2 ? 'fast' : row.leadTimeDays <= 5 ? 'normal' : 'slow'
      return selected.includes(bucket)
    }
  }
]

export const SUPPLIER_SORTS: readonly OwnerTableSortDef<SupplierItem>[] = [
  { value: 'name', label: 'Nama Pemasok', compare: (a, b) => a.name.localeCompare(b.name) },
  {
    value: 'leadTimeDays',
    label: 'Lama Kirim',
    compare: (a, b) => a.leadTimeDays - b.leadTimeDays
  }
]

export const SUPPLIER_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'contact', label: 'Kontak' },
  { id: 'leadTime', label: 'Lama Kirim' }
]

export const matchesSupplierSearch = (row: SupplierItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  (row.contactName ?? '').toLowerCase().includes(q) ||
  (row.phone ?? '').toLowerCase().includes(q) ||
  (row.email ?? '').toLowerCase().includes(q)

export function SupplierTableRow(props: {
  item: SupplierItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
  onCreateOrder: () => void
}) {
  const { item, visibleCols, canManage } = props
  return (
    <TableRow onRowClick={canManage ? props.onEdit : undefined}>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{item.name}</span>
          {item.contactName && (
            <span className="text-xs text-muted-foreground">{item.contactName}</span>
          )}
        </div>
      </TableCell>
      {visibleCols.contact && (
        <TableCell className="text-sm text-muted-foreground">
          {item.phone ?? item.email ?? 'Belum ada'}
        </TableCell>
      )}
      {visibleCols.leadTime && (
        <TableCell className="text-right">
          <TableStatusBadge
            tone={item.leadTimeDays <= 2 ? 'active' : item.leadTimeDays <= 5 ? 'info' : 'warn'}
            label={`${item.leadTimeDays} hari`}
          />
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions
            rowLabel={item.name}
            onEdit={props.onEdit}
            onDelete={props.onDelete}
            moreActions={[{ label: 'Buat Belanja Stok', onSelect: props.onCreateOrder }]}
          />
        </TableCell>
      )}
    </TableRow>
  )
}

export function renderSupplierHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Pemasok</TableHead>
      {visibleCols.contact && <TableHead>Kontak</TableHead>}
      {visibleCols.leadTime && <TableHead className="text-right">Lama Kirim</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}

export function SupplierModals(props: {
  open: boolean
  setOpen: (v: boolean) => void
  editing: SupplierItem | null
  deleting: SupplierItem | null
  setDeleting: (v: SupplierItem | null) => void
  batchEditOpen: boolean
  setBatchEditOpen: (v: boolean) => void
  batchDeleteOpen: boolean
  setBatchDeleteOpen: (v: boolean) => void
  selectedIds: string[]
  selectedNames: string[]
  onClearSelection: () => void
  mutations: ReturnType<typeof useCatalogMutations>
  batchSuppliers: ReturnType<typeof useCatalogBatchMutations>['batchSuppliers']
}) {
  return (
    <>
      <SupplierFormSheet
        open={props.open}
        onOpenChange={props.setOpen}
        editing={props.editing}
        pending={props.mutations.saveSupplier.isPending}
        onSave={async (payload) => {
          await props.mutations.saveSupplier.mutateAsync({ id: props.editing?.id, payload })
        }}
      />
      <SupplierBatchSheet
        open={props.batchEditOpen}
        onOpenChange={props.setBatchEditOpen}
        selectedCount={props.selectedIds.length}
        pending={props.batchSuppliers.isPending}
        onSubmit={async (patch) => {
          const res = await props.batchSuppliers.mutateAsync({
            action: 'update',
            ids: props.selectedIds,
            patch
          })
          props.onClearSelection()
          notifyBatchActionResult(res, `${res.processedCount} pemasok diperbarui.`)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(props.deleting)}
        onOpenChange={(next) => {
          if (!next) props.setDeleting(null)
        }}
        title="Pindahkan pemasok ke Sampah?"
        description={
          props.deleting
            ? `${props.deleting.name} dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
            : ''
        }
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={props.mutations.removeSupplier.isPending}
        onConfirm={() => {
          if (props.deleting) {
            props.mutations.removeSupplier.mutate(props.deleting.id, {
              onSuccess: () => props.setDeleting(null)
            })
          }
        }}
      />
      <BatchDeleteConfirmDialog
        open={props.batchDeleteOpen}
        onOpenChange={props.setBatchDeleteOpen}
        entityLabel="pemasok"
        selectedNames={props.selectedNames}
        pending={props.batchSuppliers.isPending}
        onConfirm={() => {
          void props.batchSuppliers
            .mutateAsync({ action: 'delete', ids: props.selectedIds })
            .then((res) => {
              props.setBatchDeleteOpen(false)
              props.onClearSelection()
              notifyBatchActionResult(res, `${res.processedCount} pemasok dipindahkan ke Sampah.`)
            })
        }}
      />
    </>
  )
}
