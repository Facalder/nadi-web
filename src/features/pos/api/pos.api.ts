import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import type { StockShortage } from '@/shared/pos-stock'
import type { PosChargeRates } from '@/shared/pos-totals'
import { API_ROUTES } from '@/shared/routes'
import type {
  PosCheckoutPayload,
  PosCustomerItem,
  PosOptionGroup,
  PosProductItem,
  PosPromoItem,
  PosShiftItem,
  PosTransactionResult
} from '../types'

export async function fetchPosProducts(signal?: AbortSignal): Promise<PosProductItem[]> {
  const items: PosProductItem[] = []
  let cursor: string | undefined
  do {
    const response = await apiClient.get<ApiResponse<CursorPage<PosProductItem>>>(
      `${API_ROUTES.CATALOG}/products`,
      { params: { activeOnly: true, itemType: 'finished_good', limit: 100, cursor }, signal }
    )
    const page = unwrapApiResponse(response)
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return items
}

export async function fetchPosCategories(
  signal?: AbortSignal
): Promise<Array<{ id: string; name: string }>> {
  const response = await apiClient.get<ApiResponse<Array<{ id: string; name: string }>>>(
    `${API_ROUTES.CATALOG}/categories`,
    { params: { itemType: 'finished_good' }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchPosConfig(signal?: AbortSignal): Promise<PosChargeRates> {
  const response = await apiClient.get<ApiResponse<PosChargeRates>>(`${API_ROUTES.POS}/config`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchPosOptionGroups(signal?: AbortSignal): Promise<PosOptionGroup[]> {
  const response = await apiClient.get<ApiResponse<PosOptionGroup[]>>(
    `${API_ROUTES.CATALOG}/option-groups`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchPosPromos(signal?: AbortSignal): Promise<CursorPage<PosPromoItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosPromoItem>>>(
    `${API_ROUTES.CATALOG}/promos`,
    { params: { activeOnly: true, limit: 50 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchPosCustomers(
  q?: string,
  signal?: AbortSignal
): Promise<CursorPage<PosCustomerItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosCustomerItem>>>(
    API_ROUTES.CUSTOMERS,
    { params: cleanParams({ q, limit: 30 }), signal }
  )
  return unwrapApiResponse(response)
}

export async function createPosQuickCustomer(payload: {
  fullName: string
  phone: string
}): Promise<PosCustomerItem> {
  const response = await apiClient.post<ApiResponse<PosCustomerItem>>(API_ROUTES.CUSTOMERS, payload)
  return unwrapApiResponse(response)
}

export async function fetchOpenPosShifts(signal?: AbortSignal): Promise<CursorPage<PosShiftItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosShiftItem>>>(
    `${API_ROUTES.POS}/shifts`,
    { params: { status: 'open', mine: 'true', limit: 1 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function openPosShift(payload: {
  openingCashIdr: number
  notes?: string | null
}): Promise<PosShiftItem> {
  const response = await apiClient.post<ApiResponse<PosShiftItem>>(
    `${API_ROUTES.POS}/shifts/open`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function closePosShift(
  shiftId: string,
  payload: { actualCashIdr: number; notes?: string | null }
): Promise<PosShiftItem> {
  const response = await apiClient.post<ApiResponse<PosShiftItem>>(
    `${API_ROUTES.POS}/shifts/${shiftId}/close`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function submitPosCheckout(
  payload: PosCheckoutPayload
): Promise<PosTransactionResult> {
  const response = await apiClient.post<ApiResponse<PosTransactionResult>>(
    `${API_ROUTES.POS}/transactions`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function checkPosStock(
  items: PosCheckoutPayload['items']
): Promise<{ shortages: StockShortage[] }> {
  const response = await apiClient.post<ApiResponse<{ shortages: StockShortage[] }>>(
    `${API_ROUTES.POS}/checkout/check`,
    { items }
  )
  return unwrapApiResponse(response)
}

export async function fetchPosRecentTransactions(
  q?: string,
  signal?: AbortSignal
): Promise<CursorPage<PosTransactionResult>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosTransactionResult>>>(
    `${API_ROUTES.POS}/transactions`,
    { params: cleanParams({ q, limit: 30 }), signal }
  )
  return unwrapApiResponse(response)
}

export async function voidPosTransaction(
  txId: string,
  reason: string,
  refundOutsideDrawer = false
): Promise<PosTransactionResult> {
  const response = await apiClient.post<ApiResponse<PosTransactionResult>>(
    `${API_ROUTES.POS}/transactions/${txId}/void`,
    { reason, refundOutsideDrawer }
  )
  return unwrapApiResponse(response)
}
