'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import {
  AccessDeniedState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { usePersistedBoolean, useUrlParamState } from '@/hooks/use-table-state'
import { hasPermission } from '@/shared/permissions'
import {
  useFinanceMutations,
  useKitchenProductsQuery,
  useKitchenQueueQuery,
  useRecentKitchenQuery
} from '../hooks/use-finance'
import type { TransactionItem } from '../types'
import {
  KitchenKanbanBoard,
  KitchenKpiFilterBar,
  type KitchenOrderFilter
} from './kitchen-board-sections'
import { aggregatePrepItems, extractKitchenStockSummary, playKitchenChime } from './kitchen-helpers'
import {
  KitchenHeaderControls,
  KitchenRailDrawer,
  KitchenSideRail,
  NoKitchenMenuAlert
} from './kitchen-side-rail'

const EMPTY_ORDERS: readonly TransactionItem[] = []

const TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
})

function useKitchenLiveEffects(items: readonly TransactionItem[], soundEnabled: boolean) {
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [liveAnnouncement, setLiveAnnouncement] = useState('')
  const knownQueuedRef = useRef<Set<string> | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const queuedIds = items.filter((o) => o.fulfillmentStatus === 'queued').map((o) => o.id)
    if (knownQueuedRef.current === null) {
      knownQueuedRef.current = new Set(queuedIds)
      return
    }
    const newlyArrived = queuedIds.filter((id) => !knownQueuedRef.current?.has(id))
    knownQueuedRef.current = new Set(queuedIds)
    if (newlyArrived.length > 0) {
      if (soundEnabled) playKitchenChime()
      setLiveAnnouncement(`${newlyArrived.length} pesanan baru masuk ke antrean dapur.`)
    }
  }, [items, soundEnabled])

  return { nowMs, liveAnnouncement }
}

function useKitchenBoardData(items: readonly TransactionItem[], filter: KitchenOrderFilter) {
  return useMemo(() => {
    const filtered = filter === 'all' ? items : items.filter((o) => o.orderType === filter)
    const queued = filtered.filter((o) => o.fulfillmentStatus === 'queued')
    const preparing = filtered.filter((o) => o.fulfillmentStatus === 'preparing')
    const ready = filtered.filter((o) => o.fulfillmentStatus === 'ready')
    const totalPortions = filtered.reduce(
      (sum, o) => sum + o.items.reduce((s, l) => s + l.qty, 0),
      0
    )
    return { queued, preparing, ready, totalPortions, prepItems: aggregatePrepItems(filtered) }
  }, [filter, items])
}

const KITCHEN_FILTER_VALUES = ['all', 'dine_in', 'takeaway', 'retail'] as const
const KITCHEN_STAGE_VALUES = ['queued', 'preparing', 'ready'] as const

function useKitchenUiState() {
  const [filter, setFilter] = useUrlParamState<KitchenOrderFilter>(
    'type',
    'all',
    KITCHEN_FILTER_VALUES
  )
  const [activeStage, setActiveStage] = useUrlParamState<'queued' | 'preparing' | 'ready'>(
    'stage',
    'queued',
    KITCHEN_STAGE_VALUES
  )
  const [soundEnabled, setSoundEnabled] = usePersistedBoolean('kitchen_sound', true)
  const [railSheetOpen, setRailSheetOpen] = useState(false)
  const [checkedLineIds, setCheckedLineIds] = useState<Set<string>>(() => new Set())
  const [pendingTxId, setPendingTxId] = useState<string | null>(null)
  const toggleLine = (lineId: string) =>
    setCheckedLineIds((prev) => {
      const next = new Set(prev)
      if (next.has(lineId)) next.delete(lineId)
      else next.add(lineId)
      return next
    })
  return {
    filter,
    setFilter,
    activeStage,
    setActiveStage,
    soundEnabled,
    setSoundEnabled,
    railSheetOpen,
    setRailSheetOpen,
    checkedLineIds,
    toggleLine,
    pendingTxId,
    setPendingTxId
  }
}

export function KitchenQueueView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canKitchen = hasPermission(permissions, 'pos:kitchen')
  const canReadProducts = hasPermission(permissions, 'products:read')
  const canPos =
    hasPermission(permissions, 'pos:transact') || hasPermission(permissions, 'pos:shift')
  const ui = useKitchenUiState()
  const queueQuery = useKitchenQueueQuery(canKitchen)
  const recentQuery = useRecentKitchenQuery(canKitchen)
  const productsQuery = useKitchenProductsQuery(canKitchen && canReadProducts)
  const mutations = useFinanceMutations()
  const items = queueQuery.data ?? EMPTY_ORDERS
  const { nowMs, liveAnnouncement } = useKitchenLiveEffects(items, ui.soundEnabled)
  const { queued, preparing, ready, totalPortions, prepItems } = useKitchenBoardData(
    items,
    ui.filter
  )
  const { kitchenMenuCount, lowStockItems } = useMemo(
    () => extractKitchenStockSummary(productsQuery.data ?? []),
    [productsQuery.data]
  )
  const lastSyncedLabel = queueQuery.dataUpdatedAt
    ? TIME_FORMATTER.format(new Date(queueQuery.dataUpdatedAt))
    : 'Menghubungkan…'

  const handleAdvance = (txId: string, status: 'preparing' | 'ready' | 'completed') => {
    ui.setPendingTxId(txId)
    mutations.advanceKitchen.mutate({ txId, status }, { onSettled: () => ui.setPendingTxId(null) })
  }

  if (meQuery.isPending || !canKitchen) {
    return (
      <div className="px-4 py-6 sm:px-6 lg:px-8">
        {meQuery.isPending ? <DataLoadingState rows={4} /> : <AccessDeniedState />}
      </div>
    )
  }

  const sideRailNode = (
    <KitchenSideRail
      prepItems={prepItems}
      canReadProducts={canReadProducts}
      productsPending={productsQuery.isPending}
      lowStockItems={lowStockItems}
      recentOrders={recentQuery.data ?? EMPTY_ORDERS}
    />
  )

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>
      <PageHeader
        title="Antrean Dapur"
        description="Pantau pesanan masuk, ringkasan porsi yang perlu dibuat, dan kesiapan stok dapur."
        actions={
          <KitchenHeaderControls
            soundEnabled={ui.soundEnabled}
            onToggleSound={() => ui.setSoundEnabled((prev) => !prev)}
            onOpenRail={() => ui.setRailSheetOpen(true)}
            isFetching={queueQuery.isFetching || recentQuery.isFetching}
            onRefresh={() => {
              void Promise.all([
                queueQuery.refetch(),
                recentQuery.refetch(),
                ...(canReadProducts ? [productsQuery.refetch()] : [])
              ]).then((results) => {
                if (results.every((result) => !result.isError)) {
                  toast.success('Data berhasil dimuat ulang.')
                }
              })
            }}
            canPos={canPos}
          />
        }
      />
      {canReadProducts && !productsQuery.isPending && kitchenMenuCount === 0 && (
        <NoKitchenMenuAlert />
      )}
      <KitchenKpiFilterBar
        queuedCount={queued.length}
        preparingCount={preparing.length}
        readyCount={ready.length}
        totalPortions={totalPortions}
        filter={ui.filter}
        onFilterChange={ui.setFilter}
        lastSyncedLabel={lastSyncedLabel}
      />
      {queueQuery.isPending ? (
        <DataLoadingState rows={4} />
      ) : queueQuery.isError ? (
        <DataErrorState onRetry={() => void queueQuery.refetch()} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <KitchenKanbanBoard
            queued={queued}
            preparing={preparing}
            ready={ready}
            activeStage={ui.activeStage}
            onStageChange={ui.setActiveStage}
            nowMs={nowMs}
            checkedLineIds={ui.checkedLineIds}
            pendingTxId={ui.pendingTxId}
            onToggleLine={ui.toggleLine}
            onAdvance={handleAdvance}
          />
          <div className="hidden xl:block">{sideRailNode}</div>
        </div>
      )}
      <KitchenRailDrawer open={ui.railSheetOpen} onOpenChange={ui.setRailSheetOpen}>
        {sideRailNode}
      </KitchenRailDrawer>
    </div>
  )
}
