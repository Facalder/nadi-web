import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  AdminPlatformSummary,
  AdminWorkspaceDetail,
  AdminWorkspaceItem,
  UpdateAdminWorkspaceStatusPayload
} from '../types'

const BASE = API_ROUTES.ADMIN

export async function fetchAdminSummary(signal?: AbortSignal): Promise<AdminPlatformSummary> {
  const response = await apiClient.get<ApiResponse<AdminPlatformSummary>>(`${BASE}/summary`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchAdminWorkspaces(
  params: { q?: string; status?: string; businessType?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<AdminWorkspaceItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<AdminWorkspaceItem>>>(
    `${BASE}/workspaces`,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchAdminWorkspaceDetail(
  workspaceId: string,
  signal?: AbortSignal
): Promise<AdminWorkspaceDetail> {
  const response = await apiClient.get<ApiResponse<AdminWorkspaceDetail>>(
    `${BASE}/workspaces/${workspaceId}`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function updateAdminWorkspaceStatus(
  workspaceId: string,
  payload: UpdateAdminWorkspaceStatusPayload
): Promise<unknown> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    `${BASE}/workspaces/${workspaceId}/status`,
    payload
  )
  return unwrapApiResponse(response)
}
