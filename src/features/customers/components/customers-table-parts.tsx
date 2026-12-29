'use client'

import type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip } from '@/components/layout/owner-table-cells'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { getPublicEnv } from '@/shared/env'
import {
  BatchDeleteConfirmDialog,
  notifyBatchActionResult
} from '@/components/layout/table-batch-bar'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { CUSTOMER_SEGMENTS } from '@/shared/enums'
import { CUSTOMER_SEGMENT_LABELS, formatIdr } from '@/shared/format'
import { formatRelativeVisitId } from '@/shared/phone'
import type { useCustomerMutations } from '../hooks/use-customers'
import type { CustomerItem } from '../types'
import { CustomerBatchSheet } from './customer-batch-sheet'
import { CustomerFormSheet } from './customer-form-sheet'

export const CUSTOMER_FILTERS: readonly OwnerTableFilterDef<CustomerItem>[] = [
  {
    key: 'segmentTag',
    label: 'Filter Kelompok Pelanggan',
    options: CUSTOMER_SEGMENTS.map((s) => ({ value: s, label: CUSTOMER_SEGMENT_LABELS[s] })),
    matches: (row, selected) => selected.includes(row.segmentTag)
  }
]

export const CUSTOMER_SORTS: readonly OwnerTableSortDef<CustomerItem>[] = [
  { value: 'fullName', label: 'Nama', compare: (a, b) => a.fullName.localeCompare(b.fullName) },
  {
    value: 'totalOrdersCount',
    label: 'Kunjungan',
    compare: (a, b) => a.totalOrdersCount - b.totalOrdersCount
  },
  {
    value: 'totalSpentIdr',
    label: 'Total Belanja',
    compare: (a, b) => a.totalSpentIdr - b.totalSpentIdr
  }
]

export const CUSTOMER_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'segment', label: 'Kelompok' },
  { id: 'visits', label: 'Kunjungan' },
  { id: 'spent', label: 'Total Belanja' }
]

export const matchesCustomerSearch = (row: CustomerItem, q: string) =>
  row.fullName.toLowerCase().includes(q) ||
  (row.phone ?? '').toLowerCase().includes(q) ||
  (row.email ?? '').toLowerCase().includes(q) ||
  row.maskCode.toLowerCase().includes(q)

export function CustomerTableRow(props: {
  item: CustomerItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { item, visibleCols, canManage } = props
  return (
    <TableRow onRowClick={canManage ? props.onEdit : undefined}>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{item.fullName}</span>
            <TableCodeChip>{item.maskCode}</TableCodeChip>
            {!item.phone && (
              <Badge variant="outline" className="text-xs">
                Belum ada WA
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {item.phone ?? item.email ?? 'Lengkapi nomor WA saat pelanggan berkunjung'} ·{' '}
            {formatRelativeVisitId(item.lastTransactionAt)}
          </span>
        </div>
      </TableCell>
      {visibleCols.segment && (
        <TableCell>
          <Badge variant="secondary">{CUSTOMER_SEGMENT_LABELS[item.segmentTag]}</Badge>
        </TableCell>
      )}
      {visibleCols.visits && (
        <TableCell className="type-numeric text-right">{item.totalOrdersCount}x</TableCell>
      )}
      {visibleCols.spent && (
        <TableCell className="type-numeric text-right font-medium">
          {formatIdr(item.totalSpentIdr)}
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions
            rowLabel={item.fullName}
            onEdit={props.onEdit}
            onDelete={props.onDelete}
          />
        </TableCell>
      )}
    </TableRow>
  )
}

export function renderCustomerHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Pelanggan</TableHead>
      {visibleCols.segment && <TableHead>Kelompok</TableHead>}
      {visibleCols.visits && <TableHead className="text-right">Kunjungan</TableHead>}
      {visibleCols.spent && <TableHead className="text-right">Total Belanja</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}

export function CustomerModals(props: {
  open: boolean
  setOpen: (v: boolean) => void
  editing: CustomerItem | null
  deleting: CustomerItem | null
  setDeleting: (v: CustomerItem | null) => void
  batchEditOpen: boolean
  setBatchEditOpen: (v: boolean) => void
  batchDeleteOpen: boolean
  setBatchDeleteOpen: (v: boolean) => void
  selectedIds: string[]
  selectedNames: string[]
  onClearSelection: () => void
  mutations: ReturnType<typeof useCustomerMutations>
}) {
  return (
    <>
      <CustomerFormSheet
        open={props.open}
        onOpenChange={props.setOpen}
        editing={props.editing}
        pending={props.mutations.saveCustomer.isPending}
        onSave={async (payload) => {
          await props.mutations.saveCustomer.mutateAsync({ id: props.editing?.id, payload })
        }}
      />
      <CustomerBatchSheet
        open={props.batchEditOpen}
        onOpenChange={props.setBatchEditOpen}
        selectedCount={props.selectedIds.length}
        pending={props.mutations.batchCustomers.isPending}
        onSubmit={async (patch) => {
          const res = await props.mutations.batchCustomers.mutateAsync({
            action: 'update',
            ids: props.selectedIds,
            patch
          })
          props.onClearSelection()
          notifyBatchActionResult(res, `${res.processedCount} pelanggan diperbarui.`)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(props.deleting)}
        onOpenChange={(n) => {
          if (!n) props.setDeleting(null)
        }}
        title="Pindahkan pelanggan ke Sampah?"
        description={`Data pelanggan dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={props.mutations.removeCustomer.isPending}
        onConfirm={() => {
          if (!props.deleting) return
          props.mutations.removeCustomer.mutate(props.deleting.id, {
            onSuccess: () => props.setDeleting(null)
          })
        }}
      />
      <BatchDeleteConfirmDialog
        open={props.batchDeleteOpen}
        onOpenChange={props.setBatchDeleteOpen}
        entityLabel="pelanggan"
        selectedNames={props.selectedNames}
        pending={props.mutations.batchCustomers.isPending}
        onConfirm={() => {
          void props.mutations.batchCustomers
            .mutateAsync({ action: 'delete', ids: props.selectedIds })
            .then((res) => {
              props.setBatchDeleteOpen(false)
              props.onClearSelection()
              notifyBatchActionResult(res, `${res.processedCount} pelanggan dipindahkan ke Sampah.`)
            })
        }}
      />
    </>
  )
}
