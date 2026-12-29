'use client'

import type { QueryClient } from '@tanstack/react-query'
import { fetchPosProducts } from '@/features/pos/api/pos.api'
import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { hasPermission, type Permission } from '@/shared/permissions'
import { API_ROUTES, parseDashboardPath } from '@/shared/routes'

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean }
}

export function isSaveDataEnabled(): boolean {
  if (typeof navigator === 'undefined') return false
  return Boolean((navigator as NavigatorWithConnection).connection?.saveData)
}

async function prefetchGet(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await apiClient.get<ApiResponse<unknown>>(path, { signal })
  return unwrapApiResponse(response)
}

export function prefetchRouteData(
  queryClient: QueryClient,
  href: string,
  permissions: readonly Permission[]
): void {
  if (isSaveDataEnabled()) return
  const { subpath } = parseDashboardPath(href)
  if (subpath === '' || subpath === '/') {
    void queryClient.prefetchQuery({
      queryKey: ['overview', 'today'],
      queryFn: ({ signal }) => prefetchGet(`${API_ROUTES.DASHBOARD}/today`, signal)
    })
    return
  }
  if (subpath.startsWith('/produk') && hasPermission(permissions, 'products:read')) {
    const itemType = subpath === '/produk/bahan' ? 'raw_material' : 'finished_good'
    void queryClient.prefetchQuery({
      queryKey: [
        'catalog',
        'products',
        {
          q: undefined,
          category: undefined,
          itemType,
          archived: false,
          cursor: undefined,
          limit: 50
        }
      ],
      queryFn: ({ signal }) =>
        prefetchGet(
          `${API_ROUTES.CATALOG}/products?itemType=${itemType}&archived=false&limit=50`,
          signal
        )
    })
    return
  }
  if (subpath.startsWith('/persetujuan') && hasPermission(permissions, 'ai:read')) {
    void queryClient.prefetchQuery({
      queryKey: ['approvals', 'proposals', { status: 'pending_approval', limit: 30 }],
      queryFn: ({ signal }) =>
        prefetchGet(`${API_ROUTES.HITL}/proposals?status=pending_approval&limit=30`, signal)
    })
    return
  }
  if (subpath.startsWith('/keuangan') && hasPermission(permissions, 'cashflow:read')) {
    void queryClient.prefetchQuery({
      queryKey: ['finance', 'cashflow-summary', { period: '30d' }],
      queryFn: ({ signal }) => prefetchGet(`${API_ROUTES.POS}/cashflow/summary?period=30d`, signal)
    })
    return
  }
  if (subpath.startsWith('/kasir') && hasPermission(permissions, 'pos:transact')) {
    void queryClient.prefetchQuery({
      queryKey: ['pos', 'products'],
      queryFn: ({ signal }) => fetchPosProducts(signal)
    })
  }
}
