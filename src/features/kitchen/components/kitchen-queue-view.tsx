'use client'

import { useMemo } from 'react'
import { toast } from '@/lib/toast'
import {
  AccessDeniedState,
  DataErrorState,
  DataLoadingState,
  StaleDataNotice
} from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { hasPermission } from '@/shared/permissions'
import { extractKitchenCategories, extractKitchenStockSummary } from '../hooks/kitchen-helpers'
import {
  useKitchenPendingIds,
  useKitchenProductsQuery,
  useKitchenQueueQuery,
  useKitchenRecentQuery,
  useKitchenStatusMutation,
  useKitchenVoidedQuery
} from '../hooks/use-kitchen'
import {
  useKitchenBoardData,
  useKitchenLiveEffects,
  useKitchenUiState
} from '../hooks/use-kitchen-ui'
import type { KitchenOrderItem, KitchenStageStatus } from '../types'
import { KitchenKanbanBoard, KitchenKpiFilterBar, KitchenPrepStrip } from './kitchen-board-sections'
import { KitchenHeaderControls, NoKitchenMenuAlert } from './kitchen-header-controls'
import { KitchenRailDrawer, KitchenSideRail } from './kitchen-side-rail'
import { KitchenVoidAlerts } from './kitchen-void-alerts'

const EMPTY_ORDERS: readonly KitchenOrderItem[] = []

const TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
})

function KitchenTopBar(props: {
  soundEnabled: boolean
  isFetching: boolean
  onToggleSound: () => void
  onOpenRail: () => void
  onRefresh: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 className="type-title text-foreground">Antrean Dapur</h1>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Sentuh item untuk mencentang. Tombol panah mengembalikan tahap, dan pesanan selesai bisa
          dipanggil ulang.
        </p>
      </div>
      <KitchenHeaderControls {...props} />
    </div>
  )
}

function KitchenMainContent(props: {
  isPending: boolean
  isError: boolean
  onRetry: () => void
  queued: readonly KitchenOrderItem[]
  preparing: readonly KitchenOrderItem[]
  ready: readonly KitchenOrderItem[]
  activeStage: 'queued' | 'preparing' | 'ready'
  onStageChange: (next: 'queued' | 'preparing' | 'ready') => void
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  pendingTxIds: ReadonlySet<string>
  onToggleLine: (lineId: string) => void
  onChangeStage: (txId: string, nextStatus: KitchenStageStatus) => void
  sideRailNode: React.ReactNode
}) {
  if (props.isPending) return <DataLoadingState variant="board" />
  if (props.isError) return <DataErrorState onRetry={props.onRetry} />
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <KitchenKanbanBoard
        queued={props.queued}
        preparing={props.preparing}
        ready={props.ready}
        activeStage={props.activeStage}
        onStageChange={props.onStageChange}
        nowMs={props.nowMs}
        checkedLineIds={props.checkedLineIds}
        pendingTxIds={props.pendingTxIds}
        onToggleLine={props.onToggleLine}
        onChangeStage={props.onChangeStage}
      />
      <div className="hidden xl:block">{props.sideRailNode}</div>
    </div>
  )
}

function useKitchenViewModel(
  workspaceId: string | undefined,
  canKitchen: boolean,
  canReadProducts: boolean
) {
  const ui = useKitchenUiState(workspaceId)
  const queueQuery = useKitchenQueueQuery(canKitchen)
  const recentQuery = useKitchenRecentQuery(canKitchen)
  const voidedQuery = useKitchenVoidedQuery(canKitchen)
  const productsQuery = useKitchenProductsQuery(canKitchen && canReadProducts)
  const statusMutation = useKitchenStatusMutation()
  const pendingTxIds = useKitchenPendingIds()
  const items = queueQuery.data ?? EMPTY_ORDERS
  const unackedVoided = useMemo(
    () => (voidedQuery.data ?? EMPTY_ORDERS).filter((o) => !ui.ackVoidIds.has(o.id)),
    [ui.ackVoidIds, voidedQuery.data]
  )
  const { nowMs, liveAnnouncement } = useKitchenLiveEffects(items, unackedVoided, ui.soundEnabled)
  const categories = useMemo(
    () => extractKitchenCategories(items, productsQuery.data ?? []),
    [items, productsQuery.data]
  )
  const board = useKitchenBoardData(items, ui.filter, ui.stationCategory)
  const stock = useMemo(
    () => extractKitchenStockSummary(productsQuery.data ?? []),
    [productsQuery.data]
  )
  const lastSyncedLabel = queueQuery.dataUpdatedAt
    ? TIME_FORMATTER.format(new Date(queueQuery.dataUpdatedAt))
    : 'Menghubungkan…'

  const handleStageChange = (txId: string, status: KitchenStageStatus) => {
    statusMutation.mutate({ txId, status })
  }

  const handleRefresh = () => {
    void Promise.all([
      queueQuery.refetch(),
      recentQuery.refetch(),
      voidedQuery.refetch(),
      ...(canReadProducts ? [productsQuery.refetch()] : [])
    ]).then((results) => {
      if (results.every((result) => !result.isError)) toast.success('Data dapur dimuat ulang.')
    })
  }

  return {
    ui,
    queueQuery,
    recentQuery,
    voidedQuery,
    productsQuery,
    unackedVoided,
    nowMs,
    liveAnnouncement,
    categories,
    board,
    stock,
    lastSyncedLabel,
    handleStageChange,
    pendingTxIds,
    handleRefresh
  }
}

export function KitchenQueueView() {
  const meQuery = useAuthMeQuery(true)
  const workspace = meQuery.data?.activeWorkspace
  const permissions = workspace?.effectivePermissions ?? []
  const canKitchen = hasPermission(permissions, 'pos:kitchen')
  const canReadProducts = hasPermission(permissions, 'products:read')
  const vm = useKitchenViewModel(workspace?.workspaceId, canKitchen, canReadProducts)

  if (meQuery.isPending || !canKitchen) {
    return (
      <div className="p-4 sm:p-6">
        {meQuery.isPending ? <DataLoadingState variant="board" /> : <AccessDeniedState />}
      </div>
    )
  }

  const sideRailNode = (
    <KitchenSideRail
      prepItems={vm.board.prepItems}
      canReadProducts={canReadProducts}
      productsPending={vm.productsQuery.isPending}
      lowStockItems={vm.stock.lowStockItems}
      recentOrders={vm.recentQuery.data ?? EMPTY_ORDERS}
      pendingTxIds={vm.pendingTxIds}
      onRecall={(txId) => vm.handleStageChange(txId, 'ready')}
    />
  )

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4 sm:p-5">
      <div role="status" aria-live="polite" className="sr-only">
        {vm.liveAnnouncement}
      </div>
      <KitchenTopBar
        soundEnabled={vm.ui.soundEnabled}
        isFetching={
          vm.queueQuery.isFetching || vm.recentQuery.isFetching || vm.voidedQuery.isFetching
        }
        onToggleSound={() => vm.ui.setSoundEnabled((prev) => !prev)}
        onOpenRail={() => vm.ui.setRailSheetOpen(true)}
        onRefresh={vm.handleRefresh}
      />
      <KitchenVoidAlerts orders={vm.unackedVoided} onAcknowledge={vm.ui.acknowledgeVoid} />
      {canReadProducts && !vm.productsQuery.isPending && vm.stock.kitchenMenuCount === 0 && (
        <NoKitchenMenuAlert />
      )}
      <KitchenKpiFilterBar
        totalPortions={vm.board.totalPortions}
        filter={vm.ui.filter}
        onFilterChange={vm.ui.setFilter}
        categories={vm.categories}
        stationCategory={vm.ui.stationCategory}
        onStationCategoryChange={vm.ui.setStationCategory}
        lastSyncedLabel={vm.lastSyncedLabel}
      />
      {vm.queueQuery.isRefetchError && (
        <StaleDataNotice
          message={`Pesanan baru mungkin belum tampil. Data terakhir pukul ${vm.lastSyncedLabel}.`}
          onRetry={() => void vm.queueQuery.refetch()}
        />
      )}
      <KitchenPrepStrip items={vm.board.prepItems} />
      <KitchenMainContent
        isPending={vm.queueQuery.isPending}
        isError={vm.queueQuery.isLoadingError}
        onRetry={() => void vm.queueQuery.refetch()}
        queued={vm.board.queued}
        preparing={vm.board.preparing}
        ready={vm.board.ready}
        activeStage={vm.ui.activeStage}
        onStageChange={vm.ui.setActiveStage}
        nowMs={vm.nowMs}
        checkedLineIds={vm.ui.checkedLineIds}
        pendingTxIds={vm.pendingTxIds}
        onToggleLine={vm.ui.toggleLine}
        onChangeStage={vm.handleStageChange}
        sideRailNode={sideRailNode}
      />
      <KitchenRailDrawer open={vm.ui.railSheetOpen} onOpenChange={vm.ui.setRailSheetOpen}>
        {sideRailNode}
      </KitchenRailDrawer>
    </div>
  )
}
