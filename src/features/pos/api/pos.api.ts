import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  PosCheckoutPayload,
  PosCustomerItem,
  PosProductItem,
  PosPromoItem,
  PosShiftItem,
  PosTransactionResult
} from '../types'

export async function fetchPosProducts(signal?: AbortSignal): Promise<CursorPage<PosProductItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosProductItem>>>(
    `${API_ROUTES.CATALOG}/products`,
    { params: { activeOnly: true, limit: 100 }, signal }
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
  signal?: AbortSignal
): Promise<CursorPage<PosCustomerItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosCustomerItem>>>(
    API_ROUTES.CUSTOMERS,
    { params: { limit: 100 }, signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchOpenPosShifts(signal?: AbortSignal): Promise<CursorPage<PosShiftItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PosShiftItem>>>(
    `${API_ROUTES.POS}/shifts`,
    { params: { status: 'open', limit: 5 }, signal }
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
