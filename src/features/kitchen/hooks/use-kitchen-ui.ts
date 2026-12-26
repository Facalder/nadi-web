'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { usePersistedBoolean, useUrlParamState } from '@/hooks/use-table-state'
import { safeStorage } from '@/lib/safe-storage'
import type { KitchenOrderFilter, KitchenOrderItem } from '../types'
import {
  aggregatePrepItems,
  ALL_STATION_CATEGORY,
  filterOrdersByCategory,
  playKitchenChime,
  playKitchenVoidAlert
} from './kitchen-helpers'

const KITCHEN_FILTER_VALUES = ['all', 'dine_in', 'takeaway'] as const
const KITCHEN_STAGE_VALUES = ['queued', 'preparing', 'ready'] as const

function readIds(storageKey: string): Set<string> {
  const raw = safeStorage.get(storageKey)
  if (!raw) return new Set()
  try {
    const parsed = JSON.parse(raw) as unknown
    return new Set(
      Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
    )
  } catch {
    return new Set()
  }
}

function usePersistedIds(storageKey: string, limit: number) {
  const [state, setState] = useState(() => ({ key: storageKey, ids: readIds(storageKey) }))
  if (state.key !== storageKey) setState({ key: storageKey, ids: readIds(storageKey) })

  const toggle = (id: string) =>
    setState((prev) => {
      const ids = new Set(prev.ids)
      if (ids.has(id)) ids.delete(id)
      else ids.add(id)
      safeStorage.set(prev.key, JSON.stringify(Array.from(ids).slice(-limit)))
      return { key: prev.key, ids }
    })

  return [state.ids, toggle] as const
}

export function useKitchenLiveEffects(
  items: readonly KitchenOrderItem[],
  unackedVoided: readonly KitchenOrderItem[],
  soundEnabled: boolean
) {
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [liveAnnouncement, setLiveAnnouncement] = useState('')
  const knownQueuedRef = useRef<Set<string> | null>(null)
  const knownVoidRef = useRef<Set<string> | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 10_000)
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

  useEffect(() => {
    const voidIds = unackedVoided.map((o) => o.id)
    if (knownVoidRef.current === null) {
      knownVoidRef.current = new Set(voidIds)
      return
    }
    const newlyVoided = voidIds.filter((id) => !knownVoidRef.current?.has(id))
    knownVoidRef.current = new Set(voidIds)
    if (newlyVoided.length > 0) {
      if (soundEnabled) playKitchenVoidAlert()
      setLiveAnnouncement(`${newlyVoided.length} pesanan dibatalkan oleh kasir.`)
    }
  }, [soundEnabled, unackedVoided])

  return { nowMs, liveAnnouncement }
}

export function useKitchenBoardData(
  items: readonly KitchenOrderItem[],
  filter: KitchenOrderFilter,
  stationCategory: string
) {
  return useMemo(() => {
    const byType = filter === 'all' ? items : items.filter((o) => o.orderType === filter)
    const filtered = filterOrdersByCategory(byType, stationCategory)
    const queued = filtered.filter((o) => o.fulfillmentStatus === 'queued')
    const preparing = filtered.filter((o) => o.fulfillmentStatus === 'preparing')
    const ready = filtered.filter((o) => o.fulfillmentStatus === 'ready')
    const totalPortions = [...queued, ...preparing].reduce(
      (sum, o) => sum + o.items.reduce((s, l) => s + (l.isOtherStation ? 0 : l.qty), 0),
      0
    )
    return { queued, preparing, ready, totalPortions, prepItems: aggregatePrepItems(filtered) }
  }, [filter, items, stationCategory])
}

export function useKitchenUiState(workspaceId: string | undefined) {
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
  const [stationCategory, setStationCategory] = useState(ALL_STATION_CATEGORY)
  const [soundEnabled, setSoundEnabled] = usePersistedBoolean('kitchen_sound', true)
  const [railSheetOpen, setRailSheetOpen] = useState(false)
  const [pendingTxId, setPendingTxId] = useState<string | null>(null)
  const scope = workspaceId ?? 'default'
  const [checkedLineIds, toggleLine] = usePersistedIds(`kitchen:checked:${scope}`, 300)
  const [ackVoidIds, toggleAckVoid] = usePersistedIds(`nadi:kitchen:ack-void:${scope}`, 50)

  const acknowledgeVoid = (txId: string) => {
    if (!ackVoidIds.has(txId)) toggleAckVoid(txId)
  }

  return {
    filter,
    setFilter,
    activeStage,
    setActiveStage,
    stationCategory,
    setStationCategory,
    soundEnabled,
    setSoundEnabled,
    railSheetOpen,
    setRailSheetOpen,
    checkedLineIds,
    toggleLine,
    pendingTxId,
    setPendingTxId,
    ackVoidIds,
    acknowledgeVoid
  }
}
