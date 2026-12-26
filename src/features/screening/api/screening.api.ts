import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type { ScreeningDto } from '@/shared/screening'

const BASE = `${API_ROUTES.HITL}/screening`

export async function fetchScreening(signal?: AbortSignal): Promise<ScreeningDto> {
  const response = await apiClient.get<ApiResponse<ScreeningDto>>(BASE, { signal })
  return unwrapApiResponse(response)
}

export async function proposeFinding(findingId: string): Promise<void> {
  await apiClient.post(`${BASE}/propose`, { findingId })
}
