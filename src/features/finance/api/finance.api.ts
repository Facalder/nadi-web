import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import type { BatchActionResult, CashflowBatchActionInput } from '@/shared/batch-schemas'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  CashflowBreakdown,
  CashflowBreakdownParams,
  CashflowItem,
  CashflowRangeParams,
  CashflowSummary,
  CreateCashflowPayload,
  ShiftItem,
  TransactionItem
} from '../types'

const BASE = API_ROUTES.POS

export async function fetchCashflowSummary(
  params: CashflowRangeParams,
  signal?: AbortSignal
): Promise<CashflowSummary> {
  const response = await apiClient.get<ApiResponse<CashflowSummary>>(`${BASE}/cashflow/summary`, {
    params,
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchCashflowBreakdown(
  params: CashflowBreakdownParams,
  signal?: AbortSignal
): Promise<CashflowBreakdown> {
  const response = await apiClient.get<ApiResponse<CashflowBreakdown>>(
    `${BASE}/cashflow/breakdown`,
    { params, signal }
  )
  return unwrapApiResponse(response)
}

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

export async function batchCashflow(payload: CashflowBatchActionInput): Promise<BatchActionResult> {
  const response = await apiClient.post<ApiResponse<BatchActionResult>>(
    `${BASE}/cashflow/batch`,
    payload
  )
  return unwrapApiResponse(response)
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

export async function voidTransaction(
  txId: string,
  reason: string,
  refundOutsideDrawer = false
): Promise<TransactionItem> {
  const response = await apiClient.post<ApiResponse<TransactionItem>>(
    `${BASE}/transactions/${txId}/void`,
    { reason, refundOutsideDrawer }
  )
  return unwrapApiResponse(response)
}
