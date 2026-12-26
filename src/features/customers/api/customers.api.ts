import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import type { BatchActionResult, CustomerBatchActionInput } from '@/shared/batch-schemas'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type { CustomerItem, CustomerSavePayload } from '../types'

const BASE = API_ROUTES.CUSTOMERS

export async function fetchCustomers(
  params: { q?: string; segmentTag?: string; archived?: boolean; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<CustomerItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<CustomerItem>>>(BASE, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function createCustomer(payload: CustomerSavePayload): Promise<CustomerItem> {
  const response = await apiClient.post<ApiResponse<CustomerItem>>(BASE, payload)
  return unwrapApiResponse(response)
}

export async function updateCustomer(
  id: string,
  payload: CustomerSavePayload
): Promise<CustomerItem> {
  const response = await apiClient.patch<ApiResponse<CustomerItem>>(`${BASE}/${id}`, payload)
  return unwrapApiResponse(response)
}

export async function deleteCustomer(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/${id}`)
}

export async function batchCustomers(
  payload: CustomerBatchActionInput
): Promise<BatchActionResult> {
  const response = await apiClient.post<ApiResponse<BatchActionResult>>(`${BASE}/batch`, payload)
  return unwrapApiResponse(response)
}
