import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  AdminAuditDto,
  AdminUserDto,
  ListAdminAuditQuery,
  ListAdminUsersQuery,
  UpdateUserAccessInput
} from '../types'

export async function fetchAdminUsers(
  params: Partial<ListAdminUsersQuery>,
  signal?: AbortSignal
): Promise<CursorPage<AdminUserDto>> {
  const response = await apiClient.get<ApiResponse<CursorPage<AdminUserDto>>>(
    API_ROUTES.ADMIN_USERS,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function updateUserAccess(
  userId: string,
  payload: UpdateUserAccessInput
): Promise<unknown> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    `${API_ROUTES.ADMIN_USERS}/${encodeURIComponent(userId)}/access`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function fetchAdminAudit(
  params: Partial<ListAdminAuditQuery>,
  signal?: AbortSignal
): Promise<CursorPage<AdminAuditDto>> {
  const response = await apiClient.get<ApiResponse<CursorPage<AdminAuditDto>>>(
    API_ROUTES.ADMIN_AUDIT,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}
