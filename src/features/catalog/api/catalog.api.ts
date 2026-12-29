import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, CursorPage } from '@/shared/api-contract'
import type {
  BatchActionResult,
  ProductBatchActionInput,
  PromoBatchActionInput,
  SupplierBatchActionInput
} from '@/shared/batch-schemas'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type {
  StarterDraftRequest,
  StarterDraftResponse,
  StarterSeedProduct
} from '@/shared/starter-seed-schemas'
import type {
  CreatePoPayload,
  ProductItem,
  ProductSavePayload,
  PromoItem,
  PromoSavePayload,
  PurchaseOrderEntry,
  SupplierItem,
  SupplierSavePayload
} from '../types'

const BASE = API_ROUTES.CATALOG

export async function fetchProducts(
  params: {
    q?: string
    category?: string
    itemType?: string
    activeOnly?: boolean
    archived?: boolean
    cursor?: string
    limit?: number
  },
  signal?: AbortSignal
): Promise<CursorPage<ProductItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<ProductItem>>>(`${BASE}/products`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function createProduct(payload: ProductSavePayload): Promise<ProductItem> {
  const response = await apiClient.post<ApiResponse<ProductItem>>(`${BASE}/products`, payload)
  return unwrapApiResponse(response)
}

export async function uploadProductImage(file: File): Promise<{ imageUrl: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await apiClient.post<ApiResponse<{ imageUrl: string }>>(
    `${BASE}/products/image`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  )
  return unwrapApiResponse(response)
}

export async function updateProduct(id: string, payload: ProductSavePayload): Promise<ProductItem> {
  const rest = { ...payload }
  delete rest.stockQty
  const response = await apiClient.patch<ApiResponse<ProductItem>>(`${BASE}/products/${id}`, rest)
  return unwrapApiResponse(response)
}

export async function adjustProductStock(
  id: string,
  payload: { qtyDelta: number; reason?: string }
): Promise<ProductItem> {
  const response = await apiClient.post<ApiResponse<ProductItem>>(
    `${BASE}/products/${id}/stock-adjust`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function deleteProduct(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/products/${id}`)
}

export async function batchProducts(payload: ProductBatchActionInput): Promise<BatchActionResult> {
  const response = await apiClient.post<ApiResponse<BatchActionResult>>(
    `${BASE}/products/batch`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function requestStarterMenuDraft(
  payload: StarterDraftRequest
): Promise<StarterDraftResponse> {
  const response = await apiClient.post<ApiResponse<StarterDraftResponse>>(
    `${API_ROUTES.WORKSPACES}/starter-draft`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function seedStarterProducts(options?: {
  customItems?: StarterSeedProduct[]
}): Promise<{
  insertedCount: number
  skippedCount: number
}> {
  const body =
    options?.customItems && options.customItems.length > 0
      ? { customItems: options.customItems }
      : {}
  const response = await apiClient.post<
    ApiResponse<{ insertedCount: number; skippedCount: number }>
  >(`${BASE}/products/seed-starter`, body)
  return unwrapApiResponse(response)
}

export async function fetchSuppliers(
  params: { q?: string; archived?: boolean; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<SupplierItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<SupplierItem>>>(`${BASE}/suppliers`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function createSupplier(payload: SupplierSavePayload): Promise<SupplierItem> {
  const response = await apiClient.post<ApiResponse<SupplierItem>>(`${BASE}/suppliers`, payload)
  return unwrapApiResponse(response)
}

export async function updateSupplier(
  id: string,
  payload: SupplierSavePayload
): Promise<SupplierItem> {
  const response = await apiClient.patch<ApiResponse<SupplierItem>>(
    `${BASE}/suppliers/${id}`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function deleteSupplier(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/suppliers/${id}`)
}

export async function batchSuppliers(
  payload: SupplierBatchActionInput
): Promise<BatchActionResult> {
  const response = await apiClient.post<ApiResponse<BatchActionResult>>(
    `${BASE}/suppliers/batch`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function fetchPromos(
  params: { archived?: boolean; cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<PromoItem>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PromoItem>>>(`${BASE}/promos`, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function createPromo(payload: PromoSavePayload): Promise<PromoItem> {
  const response = await apiClient.post<ApiResponse<PromoItem>>(`${BASE}/promos`, payload)
  return unwrapApiResponse(response)
}

export async function updatePromo(id: string, payload: PromoSavePayload): Promise<PromoItem> {
  const response = await apiClient.patch<ApiResponse<PromoItem>>(`${BASE}/promos/${id}`, payload)
  return unwrapApiResponse(response)
}

export async function deletePromo(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/promos/${id}`)
}

export async function batchPromos(payload: PromoBatchActionInput): Promise<BatchActionResult> {
  const response = await apiClient.post<ApiResponse<BatchActionResult>>(
    `${BASE}/promos/batch`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function fetchPurchaseOrders(
  params: { cursor?: string; limit?: number },
  signal?: AbortSignal
): Promise<CursorPage<PurchaseOrderEntry>> {
  const response = await apiClient.get<ApiResponse<CursorPage<PurchaseOrderEntry>>>(
    `${BASE}/purchase-orders`,
    { params: cleanParams(params), signal }
  )
  return unwrapApiResponse(response)
}

export async function createPurchaseOrder(payload: CreatePoPayload): Promise<PurchaseOrderEntry> {
  const response = await apiClient.post<ApiResponse<PurchaseOrderEntry>>(
    `${BASE}/purchase-orders`,
    payload
  )
  return unwrapApiResponse(response)
}

export async function transitionPurchaseOrder(
  poId: string,
  action: 'issue' | 'receive' | 'cancel',
  options?: { recordCashflow?: boolean }
): Promise<PurchaseOrderEntry> {
  const params =
    action === 'receive' && options?.recordCashflow === false
      ? { recordCashflow: 'false' }
      : undefined
  const response = await apiClient.post<ApiResponse<PurchaseOrderEntry>>(
    `${BASE}/purchase-orders/${poId}/${action}`,
    {},
    { params }
  )
  return unwrapApiResponse(response)
}

export async function deletePurchaseOrder(poId: string): Promise<void> {
  await apiClient.delete(`${BASE}/purchase-orders/${poId}`)
}
