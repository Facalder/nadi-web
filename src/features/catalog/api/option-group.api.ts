import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import type { OptionGroupInput } from '@/shared/menu-options'
import { API_ROUTES } from '@/shared/routes'
import type { MenuOptionGroup } from '../types'

const BASE = `${API_ROUTES.CATALOG}/option-groups`

export async function fetchOptionGroups(signal?: AbortSignal): Promise<MenuOptionGroup[]> {
  const response = await apiClient.get<ApiResponse<MenuOptionGroup[]>>(BASE, { signal })
  return unwrapApiResponse(response)
}

export async function createOptionGroup(payload: OptionGroupInput): Promise<MenuOptionGroup> {
  const response = await apiClient.post<ApiResponse<MenuOptionGroup>>(BASE, payload)
  return unwrapApiResponse(response)
}

export async function updateOptionGroup(
  id: string,
  payload: OptionGroupInput
): Promise<MenuOptionGroup> {
  const response = await apiClient.put<ApiResponse<MenuOptionGroup>>(`${BASE}/${id}`, payload)
  return unwrapApiResponse(response)
}

export async function deleteOptionGroup(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/${id}`)
}
