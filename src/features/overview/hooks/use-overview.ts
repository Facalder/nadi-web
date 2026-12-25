'use client'

import { useQuery } from '@tanstack/react-query'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  fetchOverviewProducts,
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
