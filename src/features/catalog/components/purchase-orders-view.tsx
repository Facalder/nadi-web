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
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions, type TableRowActionMenuItem } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { formatDateId, formatIdr, PO_STATUS_LABELS } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'
import {
  useCatalogMutations,
  useProductsQuery,
  usePurchaseOrdersQuery,
  useSuppliersQuery
} from '../hooks/use-catalog'
import type { PurchaseOrderEntry } from '../types'
import { PoFormSheet } from './po-form-sheet'

const PO_FILTERS: readonly OwnerTableFilterDef<PurchaseOrderEntry>[] = [
  {
    key: 'status',
    label: 'Filter Status Pesanan',
    options: Object.entries(PO_STATUS_LABELS).map(([value, label]) => ({ value, label })),
    matches: (row, selected) => selected.includes(row.status)
  }
]

const PO_SORTS: readonly OwnerTableSortDef<PurchaseOrderEntry>[] = [
  {
    value: 'createdAt',
    label: 'Tanggal',
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt)
  },
  { value: 'totalIdr', label: 'Total', compare: (a, b) => a.totalIdr - b.totalIdr },
  {
    value: 'supplierName',
    label: 'Pemasok',
    compare: (a, b) => a.supplierName.localeCompare(b.supplierName)
  }
]

const PO_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'date', label: 'Tanggal' },
  { id: 'total', label: 'Total' },
  { id: 'status', label: 'Status' }
]

const matchesPoSearch = (row: PurchaseOrderEntry, q: string) =>
  row.poNumber.toLowerCase().includes(q) || row.supplierName.toLowerCase().includes(q)

function getPoMoreActions(
  po: PurchaseOrderEntry,
  onTransition: (id: string, action: 'issue' | 'receive' | 'cancel') => void
): TableRowActionMenuItem[] {
  const actions: TableRowActionMenuItem[] = []
  if (po.status === 'draft') {
    actions.push({ label: 'Kirim Pesanan', onSelect: () => onTransition(po.id, 'issue') })
  }
  if (po.status === 'issued') {
    actions.push({ label: 'Terima Stok', onSelect: () => onTransition(po.id, 'receive') })
  }
  if (po.status === 'draft' || po.status === 'issued') {
    actions.push({
      label: 'Batalkan',
      variant: 'destructive',
      onSelect: () => onTransition(po.id, 'cancel')
    })
  }
  return actions
}

function PoTableRow({
  po,
  visibleCols,
  canManage,
  onTransition,
  onDelete
}: {
  po: PurchaseOrderEntry
  visibleCols: Record<string, boolean>
  canManage: boolean
  onTransition: (poId: string, action: 'issue' | 'receive' | 'cancel') => void
  onDelete: () => void
}) {
  const actions = getPoMoreActions(po, onTransition)
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground">{po.supplierName}</span>
          <TableCodeChip>{po.poNumber}</TableCodeChip>
        </div>
      </TableCell>
      {visibleCols.date && (
        <TableCell className="text-sm text-muted-foreground">
          {formatDateId(po.createdAt)}
        </TableCell>
      )}
      {visibleCols.total && (
        <TableCell className="type-numeric text-right font-medium">
          {formatIdr(po.totalIdr)}
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={
              po.status === 'received'
                ? 'active'
                : po.status === 'cancelled'
                  ? 'danger'
                  : po.status === 'issued'
                    ? 'info'
                    : 'muted'
            }
            label={PO_STATUS_LABELS[po.status]}
          />
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          <TableRowActions
            rowLabel={po.poNumber}
            onDelete={po.status === 'draft' ? onDelete : undefined}
            moreActions={actions.length > 0 ? actions : undefined}
          />
        </TableCell>
      )}
    </TableRow>
  )
}

export function PurchaseOrdersView() {
  const meQuery = useAuthMeQuery(true)
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'suppliers:manage'
  )
  const cursor = useCursorStack()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<PurchaseOrderEntry | null>(null)
  const query = usePurchaseOrdersQuery({ cursor: cursor.currentCursor, limit: 50 })
  const suppliersQuery = useSuppliersQuery({ limit: 100 })
  const productsQuery = useProductsQuery({ limit: 100 })
  const mutations = useCatalogMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pesanan Stok (PO)"
        description="Tandai pesanan saat barang tiba agar stok otomatis bertambah."
        actions={
          <>
            {canManage && (
              <PageHeaderButton onClick={() => setOpen(true)}>Buat Pesanan Stok</PageHeaderButton>
            )}
            <PageHeaderLink href={ROUTES.SUPPLIERS} variant="outline">
              Kelola Pemasok
            </PageHeaderLink>
          </>
        }
      />

      <OwnerDataTable
        rows={items}
        getRowId={(po) => po.id}
        searchName="po-search"
        searchPlaceholder="Cari nomor pesanan atau pemasok…"
        matchesSearch={matchesPoSearch}
        filters={PO_FILTERS}
        sortOptions={PO_SORTS}
        defaultSortBy="createdAt"
        defaultSortDir="desc"
        columns={PO_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada pesanan stok"
        emptyDescription="Buat pesanan stok (PO) saat membeli ulang barang."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Nomor & Pemasok</TableHead>
            {visibleCols.date && <TableHead>Tanggal</TableHead>}
            {visibleCols.total && <TableHead className="text-right">Total</TableHead>}
            {visibleCols.status && <TableHead>Status</TableHead>}
            {canManage && (
              <TableHead className="w-28 text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        )}
        renderRow={(po, visibleCols) => (
          <PoTableRow
            po={po}
            visibleCols={visibleCols}
            canManage={canManage}
            onTransition={(poId, action) => mutations.transitionPo.mutate({ poId, action })}
            onDelete={() => setDeleting(po)}
          />
        )}
      />

      <PoFormSheet
        open={open}
        onOpenChange={setOpen}
        suppliers={suppliersQuery.data?.items ?? []}
        suppliersStatus={suppliersQuery.status}
        products={productsQuery.data?.items ?? []}
        productsStatus={productsQuery.status}
        pending={mutations.createPo.isPending}
        onCreate={async (payload) => {
          await mutations.createPo.mutateAsync(payload)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan pesanan stok ke Sampah?"
        description="Pesanan draf ini dapat dikembalikan selama 30 hari."
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removePo.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removePo.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
