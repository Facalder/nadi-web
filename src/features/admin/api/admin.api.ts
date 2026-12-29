import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  AdminPlatformControlsDto,
  AdminPlatformSummary,
  AdminStuckFilter,
  AdminWorkspaceDetail,
  AdminWorkspaceItem,
  BroadcastContentInput,
  BroadcastDto,
  BroadcastOverviewDto,
  CreateBroadcastInput,
  UpdateAdminWorkspaceStatusPayload,
  UpdatePlatformControlsInput
} from '../types'

const BASE = API_ROUTES.ADMIN

export async function fetchAdminSummary(signal?: AbortSignal): Promise<AdminPlatformSummary> {
  const response = await apiClient.get<ApiResponse<AdminPlatformSummary>>(`${BASE}/summary`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchAdminWorkspaces(
  params: {
    q?: string
    status?: string
    businessType?: string
    stuck?: AdminStuckFilter
    cursor?: string
    limit?: number
  },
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

export async function fetchAdminControls(signal?: AbortSignal): Promise<AdminPlatformControlsDto> {
  const response = await apiClient.get<ApiResponse<AdminPlatformControlsDto>>(`${BASE}/controls`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function updateAdminControls(
  payload: UpdatePlatformControlsInput
): Promise<AdminPlatformControlsDto> {
  const response = await apiClient.patch<ApiResponse<AdminPlatformControlsDto>>(
    `${BASE}/controls`,
    payload
  )
  return unwrapApiResponse(response)
}

const BROADCASTS = API_ROUTES.ADMIN_BROADCASTS

export async function fetchBroadcastOverview(signal?: AbortSignal): Promise<BroadcastOverviewDto> {
  const response = await apiClient.get<ApiResponse<BroadcastOverviewDto>>(BROADCASTS, { signal })
  return unwrapApiResponse(response)
}

export async function sendBroadcastTest(
  payload: BroadcastContentInput
): Promise<{ sentTo: string }> {
  const response = await apiClient.post<ApiResponse<{ sentTo: string }>>(
    `${BROADCASTS}/test`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function createBroadcast(payload: CreateBroadcastInput): Promise<BroadcastDto> {
  const response = await apiClient.post<ApiResponse<BroadcastDto>>(BROADCASTS, payload)
  return unwrapApiResponse(response)
}

export async function cancelBroadcast(broadcastId: string): Promise<BroadcastDto> {
  const response = await apiClient.post<ApiResponse<BroadcastDto>>(
    `${BROADCASTS}/${broadcastId}/cancel`
  )
  return unwrapApiResponse(response)
}
