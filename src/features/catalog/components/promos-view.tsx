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
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { formatDateId, formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useCatalogMutations, usePromosQuery } from '../hooks/use-catalog'
import type { PromoItem } from '../types'
import { PromoFormSheet } from './promo-form-sheet'

const PROMO_FILTERS: readonly OwnerTableFilterDef<PromoItem>[] = [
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

const PROMO_SORTS: readonly OwnerTableSortDef<PromoItem>[] = [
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

const PROMO_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'discount', label: 'Potongan' },
  { id: 'period', label: 'Masa Berlaku' },
  { id: 'status', label: 'Status' }
]

const matchesPromoSearch = (row: PromoItem, q: string) =>
  row.name.toLowerCase().includes(q) || row.code.toLowerCase().includes(q)

function PromoTableRow({
  item,
  visibleCols,
  canManage,
  onEdit,
  onDelete
}: {
  item: PromoItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <TableRow>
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
          <TableRowActions rowLabel={item.name} onEdit={onEdit} onDelete={onDelete} />
        </TableCell>
      )}
    </TableRow>
  )
}

function renderPromoHeader(visibleCols: Record<string, boolean>, canManage: boolean) {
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

export function PromosView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'promos:manage')
  const canProducts = hasPermission(permissions, 'products:read')
  const cursor = useCursorStack()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<PromoItem | null>(null)
  const [deleting, setDeleting] = useState<PromoItem | null>(null)
  const query = usePromosQuery({ cursor: cursor.currentCursor, limit: 50 })
  const mutations = useCatalogMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Promo"
        description="Atur potongan harga untuk menarik pembeli."
        actions={
          (canManage || canProducts) && (
            <>
              {canManage && (
                <PageHeaderButton
                  onClick={() => {
                    setEditing(null)
                    setOpen(true)
                  }}
                >
                  Buat Promo
                </PageHeaderButton>
              )}
              {canProducts && (
                <PageHeaderLink href={routes.PRODUCTS} variant="outline">
                  Menu &amp; Stok
                </PageHeaderLink>
              )}
            </>
          )
        }
      />

      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="promo-search"
        searchPlaceholder="Cari nama atau kode promo…"
        matchesSearch={matchesPromoSearch}
        filters={PROMO_FILTERS}
        sortOptions={PROMO_SORTS}
        defaultSortBy="startsAt"
        defaultSortDir="desc"
        columns={PROMO_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada promo"
        emptyDescription="Tambahkan kode promo persen atau potongan Rupiah."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => renderPromoHeader(visibleCols, canManage)}
        renderRow={(item, visibleCols) => (
          <PromoTableRow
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

      <PromoFormSheet
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        pending={mutations.savePromo.isPending}
        onSave={async (payload) => {
          await mutations.savePromo.mutateAsync({ id: editing?.id, payload })
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(n) => {
          if (!n) setDeleting(null)
        }}
        title="Pindahkan promo ke Sampah?"
        description="Promo dapat dikembalikan selama 30 hari."
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removePromo.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removePromo.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}
