'use client'

import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack, useDebouncedValue, useUrlSearchValue } from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import { useCatalogMutations, useSuppliersQuery } from '../hooks/use-catalog'
import type { SupplierItem } from '../types'
import { SupplierDiscoveryCard } from './supplier-discovery-card'
import { SupplierFormSheet } from './supplier-form-sheet'
import { SupplierOffersCard } from './supplier-offers-card'

const SUPPLIER_FILTERS: readonly OwnerTableFilterDef<SupplierItem>[] = [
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

const SUPPLIER_SORTS: readonly OwnerTableSortDef<SupplierItem>[] = [
  { value: 'name', label: 'Nama Pemasok', compare: (a, b) => a.name.localeCompare(b.name) },
  {
    value: 'leadTimeDays',
    label: 'Lama Kirim',
    compare: (a, b) => a.leadTimeDays - b.leadTimeDays
  }
]

const SUPPLIER_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'contact', label: 'Kontak' },
  { id: 'leadTime', label: 'Lama Kirim' }
]

const matchesSupplierSearch = (row: SupplierItem, q: string) =>
  row.name.toLowerCase().includes(q) ||
  (row.contactName ?? '').toLowerCase().includes(q) ||
  (row.phone ?? '').toLowerCase().includes(q) ||
  (row.email ?? '').toLowerCase().includes(q)

function SupplierTableRow({
  item,
  visibleCols,
  canManage,
  onEdit,
  onDelete
}: {
  item: SupplierItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <TableRow>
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
          <TableRowActions rowLabel={item.name} onEdit={onEdit} onDelete={onDelete} />
        </TableCell>
      )}
    </TableRow>
  )
}

function renderSupplierHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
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

function SupplierDeleteDialog({
  target,
  pending,
  onClose,
  onConfirm
}: {
  target: SupplierItem | null
  pending: boolean
  onClose: () => void
  onConfirm: (id: string) => void
}) {
  return (
    <ConfirmActionDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title="Pindahkan pemasok ke Sampah?"
      description={target ? `${target.name} dapat dikembalikan selama 30 hari.` : ''}
      confirmLabel="Pindahkan ke Sampah"
      destructive
      pending={pending}
      onConfirm={() => {
        if (target) onConfirm(target.id)
      }}
    />
  )
}

export function SuppliersView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const canManage = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'suppliers:manage'
  )
  const [search, setSearch] = useUrlSearchValue()
  const debounced = useDebouncedValue(search, 250)
  const cursor = useCursorStack()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<SupplierItem | null>(null)
  const [deleting, setDeleting] = useState<SupplierItem | null>(null)
  const query = useSuppliersQuery({
    q: debounced || undefined,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useCatalogMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pemasok"
        description="Simpan kontak pemasok agar belanja stok lebih cepat."
        actions={
          <>
            {canManage && (
              <PageHeaderButton
                onClick={() => {
                  setEditing(null)
                  setOpen(true)
                }}
              >
                Tambah Pemasok
              </PageHeaderButton>
            )}
            <PageHeaderLink href={routes.PURCHASE_ORDERS} variant="outline">
              Belanja Stok
            </PageHeaderLink>
          </>
        }
      />

      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="supplier-search"
        searchPlaceholder="Cari nama pemasok atau nomor telepon…"
        searchValue={search}
        onSearchValueChange={(v) => {
          setSearch(v)
          cursor.reset()
        }}
        matchesSearch={matchesSupplierSearch}
        filters={SUPPLIER_FILTERS}
        sortOptions={SUPPLIER_SORTS}
        defaultSortBy="name"
        defaultSortDir="asc"
        columns={SUPPLIER_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada data pemasok"
        emptyDescription="Catat toko atau distributor langgananmu."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(cols) => renderSupplierHeader(cols, canManage)}
        renderRow={(item, visibleCols) => (
          <SupplierTableRow
            item={item}
            visibleCols={visibleCols}
            canManage={canManage}
            onEdit={() => {
              setEditing(item)
              setOpen(true)
            }}
            onDelete={() => setDeleting(item)}
          />
        )}
      />

      <SupplierDiscoveryCard
        canManage={canManage}
        saving={mutations.saveSupplier.isPending}
        onSave={(payload) => mutations.saveSupplier.mutate({ payload })}
      />
      <SupplierOffersCard canManage={canManage} />

      <SupplierFormSheet
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        pending={mutations.saveSupplier.isPending}
        onSave={async (payload) => {
          await mutations.saveSupplier.mutateAsync({ id: editing?.id, payload })
        }}
      />
      <SupplierDeleteDialog
        target={deleting}
        pending={mutations.removeSupplier.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={(id) =>
          mutations.removeSupplier.mutate(id, { onSuccess: () => setDeleting(null) })
        }
      />
    </div>
  )
}
