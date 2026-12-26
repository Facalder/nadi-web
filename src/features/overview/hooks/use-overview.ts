'use client'

import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { triggerInitialScan } from '@/features/approvals'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  fetchExecutedOverviewProposals,
  fetchOverviewProducts,
  fetchOverviewPurchasePlan,
  fetchOverviewRollups,
  fetchPendingOverviewProposals,
  fetchTodaySummary,
  fetchUnreadOverviewInsights
} from '../api/overview.api'

export const overviewQueryKeys = {
  all: ['overview'] as const,
  rollups: (days: number) => [...overviewQueryKeys.all, 'rollups', days] as const,
  today: () => [...overviewQueryKeys.all, 'today'] as const,
  products: () => [...overviewQueryKeys.all, 'products'] as const,
  pendingProposals: () => [...overviewQueryKeys.all, 'pending-proposals'] as const,
  unreadInsights: () => [...overviewQueryKeys.all, 'unread-insights'] as const
}

const SUPPRESS = { suppressGlobalErrorToast: true } as const
const TODAY_REFRESH_MS = 60000
const INITIAL_SCAN_TRIGGERED = new Set<string>()

export function useAutoInitialScan(
  workspaceId: string | undefined,
  canScanAi: boolean,
  hasBeenScanned: boolean | null | undefined
) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!workspaceId || !canScanAi || hasBeenScanned !== false) return
    if (INITIAL_SCAN_TRIGGERED.has(workspaceId)) return
    INITIAL_SCAN_TRIGGERED.add(workspaceId)
    void triggerInitialScan()
      .then(() =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: overviewQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: ['approvals'] }),
          queryClient.invalidateQueries({ queryKey: ['notifications'] })
        ])
      )
      .catch(() => {
        INITIAL_SCAN_TRIGGERED.delete(workspaceId)
      })
  }, [workspaceId, canScanAi, hasBeenScanned, queryClient])
}

export function useTodaySummaryQuery(enabled = true) {
  return useQuery({
    queryKey: overviewQueryKeys.today(),
    queryFn: ({ signal }) => fetchTodaySummary(signal),
    refetchInterval: TODAY_REFRESH_MS,
    refetchOnWindowFocus: true,
    enabled,
    meta: SUPPRESS
  })
}

export function useAssistantWork(canAi: boolean, canForecast: boolean) {
  const executed = useQuery({
    queryKey: [...overviewQueryKeys.all, 'executed-proposals'],
    queryFn: ({ signal }) => fetchExecutedOverviewProposals(signal),
    enabled: canAi,
    meta: SUPPRESS
  })
  const plan = useQuery({
    queryKey: [...overviewQueryKeys.all, 'purchase-plan'],
    queryFn: ({ signal }) => fetchOverviewPurchasePlan(signal),
    enabled: canForecast,
    meta: SUPPRESS
  })
  return { executed, plan }
}

export function useOverviewData(days: 7 | 30, permissions: readonly Permission[]) {
  const canForecast = hasPermission(permissions, 'forecast:read')
  const canProducts = hasPermission(permissions, 'products:read')
  const canAi = hasPermission(permissions, 'ai:read')
  const today = useTodaySummaryQuery()

  const rollups = useQuery({
    queryKey: overviewQueryKeys.rollups(days),
    queryFn: ({ signal }) => fetchOverviewRollups(days, signal),
    refetchInterval: TODAY_REFRESH_MS,
    enabled: canForecast,
    meta: SUPPRESS
  })

  const products = useQuery({
    queryKey: overviewQueryKeys.products(),
    queryFn: ({ signal }) => fetchOverviewProducts(signal),
    enabled: canProducts,
    meta: SUPPRESS
  })

  const pendingProposals = useQuery({
    queryKey: overviewQueryKeys.pendingProposals(),
    queryFn: ({ signal }) => fetchPendingOverviewProposals(signal),
    enabled: canAi,
    meta: SUPPRESS
  })

  const unreadInsights = useQuery({
    queryKey: overviewQueryKeys.unreadInsights(),
    queryFn: ({ signal }) => fetchUnreadOverviewInsights(signal),
    enabled: canAi,
    meta: SUPPRESS
  })

  return {
    canForecast,
    canProducts,
    canAi,
    rollups,
    today,
    products,
    pendingProposals,
    unreadInsights
  }
}
