'use client'

import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions, type TableRowActionMenuItem } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { formatDateId, formatIdr, PO_STATUS_LABELS } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import {
  useCatalogMutations,
  useProductsQuery,
  usePurchaseOrdersQuery,
  useSuppliersQuery
} from '../hooks/use-catalog'
import { usePoDraft } from '../hooks/use-po-draft'
import type { PurchaseOrderEntry } from '../types'
import { PoFormSheet } from './po-form-sheet'
import { PoDeleteDialog, PoTransitionDialog, type PoTransitionTarget } from './po-transition-dialog'
import { buildOrderUrl } from './purchase-order-message'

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
  orderUrl: string | null,
  onTransition: (id: string, action: 'issue' | 'receive' | 'cancel') => void
): TableRowActionMenuItem[] {
  const actions: TableRowActionMenuItem[] = []
  if (po.status === 'draft') {
    actions.push({ label: 'Tandai Sudah Dipesan', onSelect: () => onTransition(po.id, 'issue') })
  }
  if (po.status === 'issued' && orderUrl) {
    actions.push({
      label: 'Kirim lewat WhatsApp',
      onSelect: () => window.open(orderUrl, '_blank', 'noopener,noreferrer')
    })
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

function PoTableHeader({
  visibleCols,
  canManage
}: {
  visibleCols: Record<string, boolean>
  canManage: boolean
}) {
  return (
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
  )
}

function PoTableRow({
  po,
  orderUrl,
  visibleCols,
  canManage,
  onTransition,
  onDelete
}: {
  po: PurchaseOrderEntry
  orderUrl: string | null
  visibleCols: Record<string, boolean>
  canManage: boolean
  onTransition: (poId: string, action: 'issue' | 'receive' | 'cancel') => void
  onDelete: () => void
}) {
  const actions = getPoMoreActions(po, orderUrl, onTransition)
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
  const routes = useDashboardRoutes()
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'suppliers:manage'
  )
  const cursor = useCursorStack()
  const [deleting, setDeleting] = useState<PurchaseOrderEntry | null>(null)
  const [transition, setTransition] = useState<PoTransitionTarget | null>(null)
  const query = usePurchaseOrdersQuery({ cursor: cursor.currentCursor, limit: 50 })
  const suppliersQuery = useSuppliersQuery({ limit: 100 })
  const productsQuery = useProductsQuery({ limit: 100 })
  const mutations = useCatalogMutations()
  const items = query.data?.items ?? []
  const draft = usePoDraft(productsQuery.data?.items ?? [], suppliersQuery.data?.items ?? [])

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Belanja Stok"
        description="Tandai saat kiriman pemasok tiba agar stok otomatis bertambah."
        actions={
          <>
            {canManage && (
              <PageHeaderButton onClick={() => draft.onOpenChange(true)}>
                Buat Belanja Stok
              </PageHeaderButton>
            )}
            <PageHeaderLink href={routes.SUPPLIERS} variant="outline">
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
        emptyTitle="Belum ada belanja stok"
        emptyDescription="Buat catatan belanja stok saat membeli ulang bahan dari pemasok."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <PoTableHeader visibleCols={visibleCols} canManage={canManage} />
        )}
        renderRow={(po, visibleCols) => (
          <PoTableRow
            po={po}
            orderUrl={buildOrderUrl(
              po,
              suppliersQuery.data?.items ?? [],
              productsQuery.data?.items ?? []
            )}
            visibleCols={visibleCols}
            canManage={canManage}
            onTransition={(poId, action) =>
              action === 'issue'
                ? mutations.transitionPo.mutate({ poId, action })
                : setTransition({ po, action })
            }
            onDelete={() => setDeleting(po)}
          />
        )}
      />

      <PoFormSheet
        open={canManage && draft.open}
        onOpenChange={draft.onOpenChange}
        prefill={draft.prefill}
        suppliers={suppliersQuery.data?.items ?? []}
        suppliersStatus={suppliersQuery.status}
        products={productsQuery.data?.items ?? []}
        productsStatus={productsQuery.status}
        pending={mutations.createPo.isPending}
        onCreate={async (payload) => {
          await mutations.createPo.mutateAsync(payload)
        }}
      />
      <PoTransitionDialog
        target={transition}
        pending={mutations.transitionPo.isPending}
        onClose={() => setTransition(null)}
        onConfirm={({ po, action }, recordCashflow) =>
          mutations.transitionPo.mutate(
            { poId: po.id, action, recordCashflow },
            { onSuccess: () => setTransition(null) }
          )
        }
      />
      <PoDeleteDialog
        target={deleting}
        pending={mutations.removePo.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={(id) => mutations.removePo.mutate(id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  )
}
