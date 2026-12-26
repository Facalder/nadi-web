import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type { ProposeFindingResultDto, ScreeningDto } from '@/shared/screening'

const BASE = `${API_ROUTES.HITL}/screening`

export async function fetchScreening(signal?: AbortSignal): Promise<ScreeningDto> {
  const response = await apiClient.get<ApiResponse<ScreeningDto>>(BASE, { signal })
  return unwrapApiResponse(response)
}

export async function proposeFinding(findingId: string): Promise<ProposeFindingResultDto> {
  const response = await apiClient.post<ApiResponse<ProposeFindingResultDto>>(`${BASE}/propose`, {
    findingId
  })
  return unwrapApiResponse(response)
}
