import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  MemberItem,
  ProvisionMemberPayload,
  RoleItem,
  RoleSavePayload,
  UpdateMemberPayload
} from '../types'

export async function fetchMembers(
  params: { q?: string; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<MemberItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<MemberItem>>>(API_ROUTES.MEMBERS, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function provisionMember(payload: ProvisionMemberPayload): Promise<MemberItem> {
  const response = await apiClient.post<ApiResponse<MemberItem>>(API_ROUTES.MEMBERS, payload)
  return unwrapApiResponse(response)
}

export async function updateMemberStatus(
  memberId: string,
  payload: UpdateMemberPayload
): Promise<MemberItem> {
  const response = await apiClient.patch<ApiResponse<MemberItem>>(
    `${API_ROUTES.MEMBERS}/${memberId}`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function resetMemberPassword(
  memberId: string,
  temporaryPassword: string
): Promise<void> {
  await apiClient.post(`${API_ROUTES.MEMBERS}/${memberId}/reset-password`, { temporaryPassword })
}

export async function deleteMember(memberId: string): Promise<void> {
  await apiClient.delete(`${API_ROUTES.MEMBERS}/${memberId}`)
}

export async function fetchRoles(signal?: AbortSignal): Promise<RoleItem[]> {
  const response = await apiClient.get<ApiResponse<RoleItem[]>>(API_ROUTES.ROLES, { signal })
  return unwrapApiResponse(response)
}

export async function saveRole(
  id: string | undefined,
  payload: RoleSavePayload
): Promise<RoleItem> {
  const response = id
    ? await apiClient.patch<ApiResponse<RoleItem>>(`${API_ROUTES.ROLES}/${id}`, payload)
    : await apiClient.post<ApiResponse<RoleItem>>(API_ROUTES.ROLES, payload)
  return unwrapApiResponse(response)
}

export async function deleteRole(roleId: string): Promise<void> {
  await apiClient.delete(`${API_ROUTES.ROLES}/${roleId}`)
}
