import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  CashflowItem,
  CreateCashflowPayload,
  KitchenProductStockItem,
  ShiftItem,
  TransactionItem
} from '../types'

const BASE = API_ROUTES.POS

export async function fetchCashflow(
  params: { entryType?: string; category?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<CashflowItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<CashflowItem>>>(`${BASE}/cashflow`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function createCashflow(payload: CreateCashflowPayload): Promise<CashflowItem> {
  const response = await apiClient.post<ApiResponse<CashflowItem>>(`${BASE}/cashflow`, payload)
  return unwrapApiResponse(response)
}

export async function deleteCashflow(entryId: string): Promise<void> {
  await apiClient.delete(`${BASE}/cashflow/${entryId}`)
}

export async function fetchShifts(
  params: { status?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<ShiftItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<ShiftItem>>>(`${BASE}/shifts`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function openShift(payload: {
  openingCashIdr: number
  notes?: string | null
}): Promise<ShiftItem> {
  const response = await apiClient.post<ApiResponse<ShiftItem>>(`${BASE}/shifts/open`, payload)
  return unwrapApiResponse(response)
}

export async function closeShift(
  shiftId: string,
  payload: { actualCashIdr: number; notes?: string | null }
): Promise<ShiftItem> {
  const response = await apiClient.post<ApiResponse<ShiftItem>>(
    `${BASE}/shifts/${shiftId}/close`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function fetchTransactions(
  params: { q?: string; status?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<TransactionItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<TransactionItem>>>(
    `${BASE}/transactions`,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function voidTransaction(txId: string, reason: string): Promise<TransactionItem> {
  const response = await apiClient.post<ApiResponse<TransactionItem>>(
    `${BASE}/transactions/${txId}/void`,
    { reason }
  )
  return unwrapApiResponse(response)
}

export async function fetchKitchenQueue(signal?: AbortSignal): Promise<TransactionItem[]> {
  const response = await apiClient.get<ApiResponse<TransactionItem[]>>(`${BASE}/kitchen`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchRecentKitchenOrders(signal?: AbortSignal): Promise<TransactionItem[]> {
  const response = await apiClient.get<ApiResponse<TransactionItem[]>>(`${BASE}/kitchen/recent`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchKitchenProducts(
  signal?: AbortSignal
): Promise<KitchenProductStockItem[]> {
  const response = await apiClient.get<ApiResponse<CursorPage<KitchenProductStockItem>>>(
    `${API_ROUTES.CATALOG}/products`,
    { params: { activeOnly: 'true', limit: 100 }, signal }
  )
  return unwrapApiResponse(response).items
}

export async function updateKitchenStatus(
  txId: string,
  fulfillmentStatus: 'preparing' | 'ready' | 'completed'
): Promise<TransactionItem> {
  const response = await apiClient.patch<ApiResponse<TransactionItem>>(
    `${BASE}/kitchen/${txId}/status`,
    { fulfillmentStatus }
  )
  return unwrapApiResponse(response)
}
