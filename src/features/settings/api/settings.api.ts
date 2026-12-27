import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  AccountSessionItem,
  AuditLogItem,
  DeletedWorkspace,
  DeletionCodeResult,
  GovernancePolicy,
  GovernancePolicyPayload,
  TrashDetail,
  TrashEntry,
  WorkspaceProfile,
  WorkspaceProfilePayload
} from '../types'

export async function fetchCurrentWorkspace(signal?: AbortSignal): Promise<WorkspaceProfile> {
  const response = await apiClient.get<ApiResponse<WorkspaceProfile>>(
    `${API_ROUTES.WORKSPACES}/current`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function updateCurrentWorkspace(
  payload: WorkspaceProfilePayload
): Promise<WorkspaceProfile> {
  const response = await apiClient.patch<ApiResponse<WorkspaceProfile>>(
    `${API_ROUTES.WORKSPACES}/current`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function requestWorkspaceDeletionCode(): Promise<DeletionCodeResult> {
  const response = await apiClient.post<ApiResponse<DeletionCodeResult>>(
    `${API_ROUTES.WORKSPACES}/current/deletion-code`,
    {}
  )
  return unwrapApiResponse(response)
}

export async function deleteCurrentWorkspace(payload: {
  workspaceName: string
  code: string
}): Promise<void> {
  await apiClient.delete(`${API_ROUTES.WORKSPACES}/current`, { data: payload })
}

export async function fetchDeletedWorkspaces(signal?: AbortSignal): Promise<DeletedWorkspace[]> {
  const response = await apiClient.get<ApiResponse<DeletedWorkspace[]>>(
    `${API_ROUTES.WORKSPACES}/deleted`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function restoreDeletedWorkspace(workspaceId: string): Promise<void> {
  await apiClient.post(`${API_ROUTES.WORKSPACES}/${workspaceId}/restore`, {})
}

export async function fetchGovernancePolicy(signal?: AbortSignal): Promise<GovernancePolicy> {
  const response = await apiClient.get<ApiResponse<GovernancePolicy>>(
    `${API_ROUTES.GOVERNANCE}/policy`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function updateGovernancePolicy(
  payload: GovernancePolicyPayload
): Promise<GovernancePolicy> {
  const response = await apiClient.patch<ApiResponse<GovernancePolicy>>(
    `${API_ROUTES.GOVERNANCE}/policy`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function activateKillSwitch(reason: string): Promise<void> {
  await apiClient.post(`${API_ROUTES.GOVERNANCE}/kill-switch`, { reason })
}

export async function resumeKillSwitch(): Promise<void> {
  await apiClient.post(`${API_ROUTES.GOVERNANCE}/kill-switch/resume`, {})
}

export async function fetchAuditLogs(
  params: { eventCategory?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<AuditLogItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<AuditLogItem>>>(
    `${API_ROUTES.GOVERNANCE}/audit-logs`,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function fetchTrashItems(
  params: { entityType?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<TrashEntry>> {
  const response = await apiClient.get<ApiResponse<CursorPage<TrashEntry>>>(API_ROUTES.TRASH, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function fetchTrashDetail(
  trashId: string,
  signal?: AbortSignal
): Promise<TrashDetail> {
  const response = await apiClient.get<ApiResponse<TrashDetail>>(`${API_ROUTES.TRASH}/${trashId}`, {
    signal
  })
  return unwrapApiResponse(response)
}

export async function restoreTrashItem(trashId: string): Promise<void> {
  await apiClient.post(`${API_ROUTES.TRASH}/${trashId}/restore`, {})
}

export async function purgeTrashItem(trashId: string): Promise<void> {
  await apiClient.delete(`${API_ROUTES.TRASH}/${trashId}`)
}

export async function purgeExpiredTrash(): Promise<{ purgedCount: number }> {
  const response = await apiClient.post<ApiResponse<{ purgedCount: number }>>(
    `${API_ROUTES.TRASH}/purge-expired`,
    {}
  )
  return unwrapApiResponse(response)
}

export async function updateAccountName(name: string): Promise<void> {
  await apiClient.post(`${API_ROUTES.AUTH}/update-user`, { name })
}

export async function changeAccountPassword(payload: {
  currentPassword: string
  newPassword: string
  revokeOtherSessions: boolean
}): Promise<void> {
  await apiClient.post(`${API_ROUTES.AUTH}/change-password`, payload)
}

export async function fetchAccountSessions(signal?: AbortSignal): Promise<AccountSessionItem[]> {
  const response = await apiClient.get<ApiResponse<AccountSessionItem[]>>(
    `${API_ROUTES.AUTH}/sessions`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function revokeAccountSession(sessionId: string): Promise<void> {
  await apiClient.delete(`${API_ROUTES.AUTH}/sessions/${sessionId}`)
}

export async function revokeOtherAccountSessions(): Promise<void> {
  await apiClient.post(`${API_ROUTES.AUTH}/sessions/revoke-others`, {})
}
