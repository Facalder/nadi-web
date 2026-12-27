'use client'

import { useState } from 'react'
import { ReceiptIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableCodeChip, TableStatusBadge } from '@/components/layout/owner-table-cells'
import { PageHeader, PageHeaderLink } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack, useDebouncedValue, useUrlSearchValue } from '@/hooks/use-table-state'
import { POS_PAYMENT_METHODS } from '@/shared/enums'
import { formatDateTimeId, formatIdr, PAYMENT_METHOD_LABELS } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { formatQueueNumber } from '@/shared/phone'
import { useFinanceMutations, useTransactionsQuery } from '../hooks/use-finance'
import type { TransactionItem } from '../types'
import { TransactionDetailSheet, VoidTransactionDialog } from './transaction-sheets'

const TX_FILTERS: readonly OwnerTableFilterDef<TransactionItem>[] = [
  {
    key: 'paymentMethod',
    label: 'Filter Pembayaran',
    options: POS_PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] })),
    matches: (row, selected) => selected.includes(row.paymentMethod)
  },
  {
    key: 'status',
    label: 'Filter Status',
    options: [
      { value: 'completed', label: 'Selesai' },
      { value: 'voided', label: 'Dibatalkan' }
    ],
    matches: (row, selected) => selected.includes(row.status)
  }
]

const TX_SORTS: readonly OwnerTableSortDef<TransactionItem>[] = [
  {
    value: 'transactedAt',
    label: 'Waktu',
    compare: (a, b) => a.transactedAt.localeCompare(b.transactedAt)
  },
  { value: 'totalIdr', label: 'Total', compare: (a, b) => a.totalIdr - b.totalIdr },
  {
    value: 'receiptNo',
    label: 'No. Struk',
    compare: (a, b) => a.receiptNo.localeCompare(b.receiptNo)
  }
]

const TX_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'transactedAt', label: 'Waktu' },
  { id: 'payment', label: 'Pembayaran' },
  { id: 'total', label: 'Total' },
  { id: 'status', label: 'Status' }
]

const matchesTxSearch = (row: TransactionItem, q: string) =>
  row.receiptNo.toLowerCase().includes(q) ||
  (row.customerName?.toLowerCase().includes(q) ?? false) ||
  formatQueueNumber(row.queueNumber, row.receiptNo).toLowerCase().includes(q) ||
  PAYMENT_METHOD_LABELS[row.paymentMethod].toLowerCase().includes(q)

function TransactionTableRow({
  tx,
  visibleCols,
  onSelect
}: {
  tx: TransactionItem
  visibleCols: Record<string, boolean>
  onSelect: () => void
}) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span className="type-mono text-xs font-semibold text-foreground">
              {formatQueueNumber(tx.queueNumber, tx.receiptNo)}
            </span>
            <TableCodeChip className="font-medium">{tx.receiptNo}</TableCodeChip>
          </div>
          {tx.customerName && (
            <span className="text-xs text-muted-foreground">{tx.customerName}</span>
          )}
        </div>
      </TableCell>
      {visibleCols.transactedAt && (
        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateTimeId(tx.transactedAt)}
        </TableCell>
      )}
      {visibleCols.payment && <TableCell>{PAYMENT_METHOD_LABELS[tx.paymentMethod]}</TableCell>}
      {visibleCols.total && (
        <TableCell className="type-numeric text-right font-semibold">
          {formatIdr(tx.totalIdr)}
        </TableCell>
      )}
      {visibleCols.status && (
        <TableCell>
          <TableStatusBadge
            tone={tx.status === 'voided' ? 'danger' : 'active'}
            label={tx.status === 'voided' ? 'Dibatalkan' : 'Selesai'}
          />
        </TableCell>
      )}
      <TableCell className="text-right">
        <Button type="button" variant="outline" onClick={onSelect}>
          <ReceiptIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Lihat Struk</span>
        </Button>
      </TableCell>
    </TableRow>
  )
}

export function TransactionsView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canVoid = hasPermission(permissions, 'pos:void')
  const canShifts = hasPermission(permissions, 'pos:shift')
  const [search, setSearch] = useUrlSearchValue()
  const debounced = useDebouncedValue(search, 250)
  const cursor = useCursorStack()
  const [detail, setDetail] = useState<TransactionItem | null>(null)
  const [voidTarget, setVoidTarget] = useState<TransactionItem | null>(null)
  const query = useTransactionsQuery({
    q: debounced || undefined,
    cursor: cursor.currentCursor,
    limit: 50
  })
  const mutations = useFinanceMutations()
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Transaksi"
        description="Periksa rincian struk penjualan dan riwayat pembatalan."
        actions={
          <>
            <PageHeaderLink href={routes.POS}>Buka Kasir</PageHeaderLink>
            {canShifts && (
              <PageHeaderLink href={routes.SHIFTS} variant="outline">
                Riwayat Shift
              </PageHeaderLink>
            )}
          </>
        }
      />
      <OwnerDataTable
        rows={items}
        getRowId={(tx) => tx.id}
        searchName="tx-search"
        searchPlaceholder="Cari nomor struk atau nama pelanggan…"
        searchValue={search}
        onSearchValueChange={(v) => {
          setSearch(v)
          cursor.reset()
        }}
        matchesSearch={matchesTxSearch}
        filters={TX_FILTERS}
        sortOptions={TX_SORTS}
        defaultSortBy="transactedAt"
        defaultSortDir="desc"
        columns={TX_COLUMNS}
        hasActionsColumn
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada transaksi"
        emptyDescription="Transaksi dari Kasir akan muncul lengkap dengan rincian struk."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>No. Struk</TableHead>
            {visibleCols.transactedAt && <TableHead>Waktu</TableHead>}
            {visibleCols.payment && <TableHead>Pembayaran</TableHead>}
            {visibleCols.total && <TableHead className="text-right">Total</TableHead>}
            {visibleCols.status && <TableHead>Status</TableHead>}
            <TableHead className="w-28 text-right">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        )}
        renderRow={(tx, visibleCols) => (
          <TransactionTableRow tx={tx} visibleCols={visibleCols} onSelect={() => setDetail(tx)} />
        )}
      />

      <TransactionDetailSheet
        detail={detail}
        canVoid={canVoid}
        onClose={() => setDetail(null)}
        onRequestVoid={setVoidTarget}
      />
      <VoidTransactionDialog
        open={Boolean(voidTarget)}
        pending={mutations.voidTx.isPending}
        onOpenChange={(n) => {
          if (!n) setVoidTarget(null)
        }}
        onConfirm={async (reason, refundOutsideDrawer) => {
          if (!voidTarget) return
          await mutations.voidTx.mutateAsync({
            txId: voidTarget.id,
            reason,
            refundOutsideDrawer
          })
          setDetail(null)
        }}
      />
    </div>
  )
}
