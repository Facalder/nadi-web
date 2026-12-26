import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type { AdminSearchResult, GlobalSearchResult } from '../types'

export async function fetchWorkspaceSearch(
  params: { q: string; limit?: number },
  signal?: AbortSignal
): Promise<GlobalSearchResult> {
  const response = await apiClient.get<ApiResponse<GlobalSearchResult>>(API_ROUTES.SEARCH, {
    params,
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchAdminSearch(
  params: { q: string; limit?: number },
  signal?: AbortSignal
): Promise<AdminSearchResult> {
  const response = await apiClient.get<ApiResponse<AdminSearchResult>>(
    `${API_ROUTES.ADMIN}/search`,
    { params, signal }
  )
  return unwrapApiResponse(response)
}
