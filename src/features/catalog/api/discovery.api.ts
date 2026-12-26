import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import { API_ROUTES } from '@/shared/routes'
import type {
  SupplierOfferDto,
  SupplierPriceInput,
  SupplierSearchInput,
  SupplierSearchResultDto
} from '@/shared/supplier-discovery'

const BASE = `${API_ROUTES.CATALOG}/suppliers`

export async function discoverSuppliers(
  input: SupplierSearchInput
): Promise<SupplierSearchResultDto> {
  const response = await apiClient.post<ApiResponse<SupplierSearchResultDto>>(
    `${BASE}/discover`,
    input,
    { timeout: 30_000 }
  )
  return unwrapApiResponse(response)
}

export async function fetchSupplierOffers(
  productId: string,
  signal?: AbortSignal
): Promise<SupplierOfferDto[]> {
  const response = await apiClient.get<ApiResponse<SupplierOfferDto[]>>(`${BASE}/offers`, {
    params: { productId },
    signal
  })
  return unwrapApiResponse(response)
}

export async function saveSupplierPrice(input: SupplierPriceInput): Promise<void> {
  await apiClient.post(`${BASE}/prices`, input)
}
