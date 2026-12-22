import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type { SystemHealthPayload } from '../types'

export async function fetchSystemHealth(signal?: AbortSignal): Promise<SystemHealthPayload> {
  const response = await apiClient.get<ApiResponse<SystemHealthPayload>>(API_ROUTES.HEALTH, {
    signal
  })
  return unwrapApiResponse(response)
}
