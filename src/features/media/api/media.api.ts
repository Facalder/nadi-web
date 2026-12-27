import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import type { MediaAssetCategory } from '@/shared/enums'
import { cleanParams } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import type { MediaAsset, MediaListParams, MediaListResult } from '../types'

export async function fetchMediaAssets(
  params: MediaListParams,
  signal?: AbortSignal
): Promise<MediaListResult> {
  const response = await apiClient.get<ApiResponse<MediaListResult>>(API_ROUTES.MEDIA, {
    params: cleanParams(params),
    signal
  })
  return unwrapApiResponse(response)
}

export async function uploadMediaAsset(input: {
  file: File
  category: MediaAssetCategory
}): Promise<MediaAsset> {
  const formData = new FormData()
  formData.append('file', input.file)
  formData.append('category', input.category)
  const response = await apiClient.post<ApiResponse<MediaAsset>>(
    `${API_ROUTES.MEDIA}/upload`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  )
  return unwrapApiResponse(response)
}

export async function deleteMediaAsset(id: string): Promise<void> {
  await apiClient.delete(`${API_ROUTES.MEDIA}/${id}`)
}
