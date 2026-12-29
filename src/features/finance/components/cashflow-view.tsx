'use client'

import { useMemo, useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { OwnerDataTable } from '@/components/layout/owner-data-table'
import { PageHeader, PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { getPublicEnv } from '@/shared/env'
import {
  BatchDeleteConfirmDialog,
  notifyBatchActionResult,
  TableBatchBar,
  useTableSelection
} from '@/components/layout/table-batch-bar'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack } from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import { useCashflowQuery, useFinanceMutations, useShiftsQuery } from '../hooks/use-finance'
import type { CashflowItem } from '../types'
import { CashflowBatchSheet } from './cashflow-batch-sheet'
import { CashflowFormSheet } from './cashflow-form-sheet'
import { CashflowInsights } from './cashflow-insights'
import {
  CASHFLOW_COLUMNS,
  CASHFLOW_FILTERS,
  CASHFLOW_SORTS,
  CashflowTableRow,
  matchesCashflowSearch,
  renderCashflowHeader
} from './cashflow-table-parts'

function CashflowModals(props: {
  open: boolean
  setOpen: (v: boolean) => void
  activeShiftId: string | null
  deleting: CashflowItem | null
  setDeleting: (v: CashflowItem | null) => void
  batchEditOpen: boolean
  setBatchEditOpen: (v: boolean) => void
  batchDeleteOpen: boolean
  setBatchDeleteOpen: (v: boolean) => void
  selectedIds: string[]
  selectedNames: string[]
  onClear: () => void
  mutations: ReturnType<typeof useFinanceMutations>
}) {
  return (
    <>
      <CashflowFormSheet
        open={props.open}
        onOpenChange={props.setOpen}
        activeShiftId={props.activeShiftId}
        pending={props.mutations.addCashflow.isPending}
        onSave={async (p) => {
          await props.mutations.addCashflow.mutateAsync(p)
        }}
      />
      <CashflowBatchSheet
        open={props.batchEditOpen}
        onOpenChange={props.setBatchEditOpen}
        selectedCount={props.selectedIds.length}
        pending={props.mutations.batchCashflow.isPending}
        onSubmit={async (patch) => {
          const res = await props.mutations.batchCashflow.mutateAsync({
            action: 'update',
            ids: props.selectedIds,
            patch
          })
          props.onClear()
          notifyBatchActionResult(res, `${res.processedCount} catatan kas diperbarui.`)
        }}
      />
      <ConfirmActionDialog
        open={Boolean(props.deleting)}
        onOpenChange={(n) => {
          if (!n) props.setDeleting(null)
        }}
        title="Pindahkan catatan ke Sampah?"
        description={`Catatan dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={props.mutations.removeCashflow.isPending}
        onConfirm={() => {
          if (!props.deleting) return
          props.mutations.removeCashflow.mutate(props.deleting.id, {
            onSuccess: () => props.setDeleting(null)
          })
        }}
      />
      <BatchDeleteConfirmDialog
        open={props.batchDeleteOpen}
        onOpenChange={props.setBatchDeleteOpen}
        entityLabel="catatan kas"
        selectedNames={props.selectedNames}
        pending={props.mutations.batchCashflow.isPending}
        onConfirm={() => {
          void props.mutations.batchCashflow
            .mutateAsync({ action: 'delete', ids: props.selectedIds })
            .then((res) => {
              props.setBatchDeleteOpen(false)
              props.onClear()
              notifyBatchActionResult(
                res,
                `${res.processedCount} catatan kas dipindahkan ke Sampah.`
              )
            })
        }}
      />
    </>
  )
}

export function CashflowView() {
  const meQuery = useAuthMeQuery(true)
  const routes = useDashboardRoutes()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canManage = hasPermission(permissions, 'cashflow:manage')
  const canShifts = hasPermission(permissions, 'pos:shift')
  const cursor = useCursorStack()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<CashflowItem | null>(null)
  const [batchEditOpen, setBatchEditOpen] = useState(false)
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false)
  const query = useCashflowQuery({ cursor: cursor.currentCursor, limit: 50 })
  const openShiftsQuery = useShiftsQuery({ status: 'open', limit: 1 }, canManage && canShifts)
  const activeShiftId = openShiftsQuery.data?.items[0]?.id ?? null
  const mutations = useFinanceMutations()
  const items = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const selection = useTableSelection(useMemo(() => items.map((i) => i.id), [items]))
  const selectedNames = useMemo(
    () => items.filter((i) => selection.isSelected(i.id)).map((i) => i.description),
    [items, selection]
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Uang Masuk & Keluar"
        description="Pantau penjualan kasir, belanja stok, operasional, dan pemasukan lain di satu tempat."
        actions={
          (canManage || canShifts) && (
            <>
              {canManage && (
                <PageHeaderButton onClick={() => setOpen(true)}>Catat Uang</PageHeaderButton>
              )}
              {canShifts && (
                <PageHeaderLink href={routes.SHIFTS} variant="outline">
                  Riwayat Shift
                </PageHeaderLink>
              )}
            </>
          )
        }
      />
      <CashflowInsights />
      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="cashflow-search"
        searchPlaceholder="Cari keterangan atau kategori…"
        matchesSearch={matchesCashflowSearch}
        filters={CASHFLOW_FILTERS}
        sortOptions={CASHFLOW_SORTS}
        defaultSortBy="occurredAt"
        defaultSortDir="desc"
        columns={CASHFLOW_COLUMNS}
        hasActionsColumn={canManage}
        selection={selection}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        selectionBar={
          canManage && (
            <TableBatchBar
              selectedCount={selection.selectedCount}
              pending={mutations.batchCashflow.isPending}
              onClear={selection.clear}
              onBatchUpdate={() => setBatchEditOpen(true)}
              onBatchDelete={() => setBatchDeleteOpen(true)}
            />
          )
        }
        emptyTitle="Belum ada catatan uang masuk atau keluar"
        emptyDescription="Catat belanja bahan, listrik, gaji, atau pemasukan lain."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(cols) => renderCashflowHeader(cols, canManage)}
        renderRow={(item, visibleCols) => (
          <CashflowTableRow
            item={item}
            visibleCols={visibleCols}
            canManage={canManage}
            onDelete={() => setDeleting(item)}
          />
        )}
      />
      <CashflowModals
        open={open}
        setOpen={setOpen}
        activeShiftId={activeShiftId}
        deleting={deleting}
        setDeleting={setDeleting}
        batchEditOpen={batchEditOpen}
        setBatchEditOpen={setBatchEditOpen}
        batchDeleteOpen={batchDeleteOpen}
        setBatchDeleteOpen={setBatchDeleteOpen}
        selectedIds={selection.selectedIds}
        selectedNames={selectedNames}
        onClear={selection.clear}
        mutations={mutations}
      />
    </div>
  )
}
