import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type { KitchenOrderItem, KitchenProductStockItem, KitchenStageStatus } from '../types'

const BASE = API_ROUTES.POS

export async function fetchKitchenQueue(signal?: AbortSignal): Promise<KitchenOrderItem[]> {
  const response = await apiClient.get<ApiResponse<KitchenOrderItem[]>>(`${BASE}/kitchen`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchKitchenPulse(signal?: AbortSignal): Promise<{ marker: string }> {
  const response = await apiClient.get<ApiResponse<{ marker: string }>>(`${BASE}/kitchen/pulse`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchKitchenRecent(signal?: AbortSignal): Promise<KitchenOrderItem[]> {
  const response = await apiClient.get<ApiResponse<KitchenOrderItem[]>>(`${BASE}/kitchen/recent`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchKitchenVoided(signal?: AbortSignal): Promise<KitchenOrderItem[]> {
  const response = await apiClient.get<ApiResponse<KitchenOrderItem[]>>(`${BASE}/kitchen/voided`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchKitchenProducts(
  signal?: AbortSignal
): Promise<KitchenProductStockItem[]> {
  const items: KitchenProductStockItem[] = []
  let cursor: string | undefined
  do {
    const response = await apiClient.get<ApiResponse<CursorPage<KitchenProductStockItem>>>(
      `${API_ROUTES.CATALOG}/products`,
      { params: { activeOnly: 'true', limit: 100, cursor }, signal }
    )
    const page = unwrapApiResponse(response)
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return items
}

export async function updateKitchenOrderStatus(
  txId: string,
  fulfillmentStatus: KitchenStageStatus
): Promise<KitchenOrderItem> {
  const response = await apiClient.patch<ApiResponse<KitchenOrderItem>>(
    `${BASE}/kitchen/${txId}/status`,
    { fulfillmentStatus }
  )
  return unwrapApiResponse(response)
}
