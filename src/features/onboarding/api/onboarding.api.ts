import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  StarterDraftRequest,
  StarterDraftResponse,
  StarterSeedProduct
} from '@/shared/starter-seed-schemas'
import type {
  CreateWorkspacePayload,
  CreateWorkspaceResponseDto,
  OnboardingImportDto,
  QuickProductItem,
  StarterSeedResultDto
} from '../types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function buildIdempotencyHeader(key?: string): Record<string, string> {
  return key && UUID_RE.test(key) ? { 'Idempotency-Key': key } : {}
}

export async function createWorkspace(
  payload: CreateWorkspacePayload,
  idempotencyKey?: string
): Promise<CreateWorkspaceResponseDto> {
  const response = await apiClient.post<ApiResponse<CreateWorkspaceResponseDto>>(
    API_ROUTES.WORKSPACES,
    payload,
    { headers: buildIdempotencyHeader(idempotencyKey) }
  )
  return unwrapApiResponse(response)
}

export async function generateStarterMenuDraft(
  payload: StarterDraftRequest,
  signal?: AbortSignal
): Promise<StarterDraftResponse> {
  const response = await apiClient.post<ApiResponse<StarterDraftResponse>>(
    `${API_ROUTES.WORKSPACES}/starter-draft`,
    payload,
    { signal }
  )
  return unwrapApiResponse(response)
}

export async function seedStarterCatalog(
  excludeSkus: string[],
  customItems?: StarterSeedProduct[]
): Promise<StarterSeedResultDto> {
  const body = {
    ...(excludeSkus.length > 0 ? { excludeSkus } : {}),
    ...(customItems && customItems.length > 0 ? { customItems } : {})
  }
  const response = await apiClient.post<ApiResponse<StarterSeedResultDto>>(
    `${API_ROUTES.CATALOG}/products/seed-starter`,
    body
  )
  return unwrapApiResponse(response)
}

export async function createQuickProduct(item: QuickProductItem): Promise<{ id: string }> {
  const response = await apiClient.post<ApiResponse<{ id: string }>>(
    `${API_ROUTES.CATALOG}/products`,
    {
      name: item.name.trim(),
      sellPriceIdr: item.price,
      stockQty: item.stock,
      unit: item.unit,
      itemType: 'finished_good'
    },
    { headers: buildIdempotencyHeader(item.id) }
  )
  return unwrapApiResponse(response)
}

export async function uploadProductImport(
  file: File,
  idempotencyKey?: string
): Promise<OnboardingImportDto> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('importType', 'products')
  formData.append('isSynthetic', 'false')
  const response = await apiClient.post<ApiResponse<OnboardingImportDto>>(
    `${API_ROUTES.IMPORTS}/upload`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
        ...buildIdempotencyHeader(idempotencyKey)
      }
    }
  )
  return unwrapApiResponse(response)
}

export async function commitProductImport(importId: string): Promise<OnboardingImportDto> {
  const response = await apiClient.post<ApiResponse<OnboardingImportDto>>(
    `${API_ROUTES.IMPORTS}/${importId}/commit`,
    {}
  )
  return unwrapApiResponse(response)
}
