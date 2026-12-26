'use client'

import type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { CASHFLOW_CATEGORIES, CASHFLOW_ENTRY_TYPES, type CashflowEntrySource } from '@/shared/enums'
import {
  CASHFLOW_CATEGORY_LABELS,
  CASHFLOW_TYPE_LABELS,
  formatDateTimeId,
  formatIdr
} from '@/shared/format'
import type { CashflowItem } from '../types'

const CASHFLOW_SOURCE_LABELS: Record<CashflowEntrySource, string> = {
  manual: 'Catat Manual',
  csv_import: 'Impor CSV',
  excel_import: 'Impor Excel',
  purchase_order: 'Belanja Stok'
}

export const CASHFLOW_FILTERS: readonly OwnerTableFilterDef<CashflowItem>[] = [
  {
    key: 'entryType',
    label: 'Filter Jenis Arus',
    options: CASHFLOW_ENTRY_TYPES.map((t) => ({ value: t, label: CASHFLOW_TYPE_LABELS[t] })),
    matches: (row, selected) => selected.includes(row.entryType)
  },
  {
    key: 'category',
    label: 'Filter Kategori',
    options: CASHFLOW_CATEGORIES.map((c) => ({ value: c, label: CASHFLOW_CATEGORY_LABELS[c] })),
    matches: (row, selected) => selected.includes(row.category)
  }
]

export const CASHFLOW_SORTS: readonly OwnerTableSortDef<CashflowItem>[] = [
  {
    value: 'occurredAt',
    label: 'Waktu',
    compare: (a, b) => a.occurredAt.localeCompare(b.occurredAt)
  },
  { value: 'amountIdr', label: 'Nominal', compare: (a, b) => a.amountIdr - b.amountIdr },
  {
    value: 'description',
    label: 'Keterangan',
    compare: (a, b) => a.description.localeCompare(b.description)
  }
]

export const CASHFLOW_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'type', label: 'Jenis' },
  { id: 'occurredAt', label: 'Waktu' },
  { id: 'amount', label: 'Nominal' }
]

export const matchesCashflowSearch = (row: CashflowItem, q: string) =>
  row.description.toLowerCase().includes(q) ||
  CASHFLOW_CATEGORY_LABELS[row.category].toLowerCase().includes(q)

export function CashflowTableRow(props: {
  item: CashflowItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onDelete: () => void
}) {
  const { item, visibleCols, canManage } = props
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{item.description}</span>
          <span className="text-xs text-muted-foreground">
            {CASHFLOW_CATEGORY_LABELS[item.category]} · {CASHFLOW_SOURCE_LABELS[item.entrySource]}
            {item.shiftId ? ' · Laci shift' : ''}
          </span>
        </div>
      </TableCell>
      {visibleCols.type && (
        <TableCell>
          <TableStatusBadge
            tone={item.entryType === 'expense' ? 'danger' : 'active'}
            label={CASHFLOW_TYPE_LABELS[item.entryType]}
          />
        </TableCell>
      )}
      {visibleCols.occurredAt && (
        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateTimeId(item.occurredAt)}
        </TableCell>
      )}
      {visibleCols.amount && (
        <TableCell className="type-numeric text-right font-semibold">
          {item.entryType === 'expense' ? '-' : '+'}
          {formatIdr(item.amountIdr)}
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions rowLabel={item.description} onDelete={props.onDelete} />
        </TableCell>
      )}
    </TableRow>
  )
}

export function renderCashflowHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
  return (
    <TableRow>
      <TableHead>Keterangan</TableHead>
      {visibleCols.type && <TableHead>Jenis</TableHead>}
      {visibleCols.occurredAt && <TableHead>Waktu</TableHead>}
      {visibleCols.amount && <TableHead className="text-right">Nominal</TableHead>}
      {canManage && (
        <TableHead className="w-28 text-right">
          <span className="sr-only">Aksi</span>
        </TableHead>
      )}
    </TableRow>
  )
}
