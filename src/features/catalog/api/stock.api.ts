import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type { ProductItem, StockMovement } from '../types'
import { fetchProducts } from './catalog.api'

export async function fetchRawMaterials(signal?: AbortSignal): Promise<ProductItem[]> {
  const items: ProductItem[] = []
  let cursor: string | undefined
  do {
    const page = await fetchProducts({ itemType: 'raw_material', limit: 100, cursor }, signal)
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return items.sort((a, b) => a.name.localeCompare(b.name, 'id'))
}

export async function fetchStockMovements(
  productId: string,
  cursor: string | null,
  signal?: AbortSignal
): Promise<CursorPage<StockMovement>> {
  const response = await apiClient.get<ApiResponse<CursorPage<StockMovement>>>(
    `${API_ROUTES.CATALOG}/products/${productId}/stock-movements`,
    { params: cleanParams({ cursor: cursor ?? undefined, limit: 30 }), signal }
  )
  return unwrapApiResponse(response)
}
