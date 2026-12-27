import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import type { ProductItemType } from '@/shared/enums'
import { API_ROUTES } from '@/shared/routes'
import type { ProductCategory } from '../types'

const BASE = `${API_ROUTES.CATALOG}/categories`

export async function fetchCategories(
  itemType?: ProductItemType,
  signal?: AbortSignal
): Promise<ProductCategory[]> {
  const response = await apiClient.get<ApiResponse<ProductCategory[]>>(BASE, {
    params: itemType ? { itemType } : undefined,
    signal
  })
  return unwrapApiResponse(response)
}

export async function createCategory(payload: {
  name: string
  itemType?: ProductItemType
}): Promise<ProductCategory> {
  const response = await apiClient.post<ApiResponse<ProductCategory>>(BASE, payload)
  return unwrapApiResponse(response)
}

export async function renameCategory(
  id: string,
  payload: { name: string }
): Promise<ProductCategory> {
  const response = await apiClient.patch<ApiResponse<ProductCategory>>(`${BASE}/${id}`, payload)
  return unwrapApiResponse(response)
}

export async function reorderCategories(
  categoryIds: readonly string[],
  itemType?: ProductItemType
): Promise<void> {
  await apiClient.put(`${BASE}/order`, itemType ? { categoryIds, itemType } : { categoryIds })
}

export async function deleteCategory(
  id: string
): Promise<{ movedProductCount: number; fallbackCategory?: string }> {
  const response = await apiClient.delete<
    ApiResponse<{ movedProductCount: number; fallbackCategory?: string }>
  >(`${BASE}/${id}`)
  return unwrapApiResponse(response)
}
