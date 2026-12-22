import axios, { AxiosError, type AxiosResponse } from 'axios'
import type { ApiErrorResponse, ApiResponse } from '@/shared/api-contract'
import { ApiClientError } from '@/shared/api-error'
import { getPublicEnv } from '@/shared/env'

const publicEnv = getPublicEnv()

export const apiClient = axios.create({
  baseURL: publicEnv.NEXT_PUBLIC_API_BASE_URL,
  timeout: publicEnv.NEXT_PUBLIC_API_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
})

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error
  }
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 500
    const body = error.response?.data as ApiErrorResponse | undefined
    return new ApiClientError({
      status,
      code: body?.error?.code ?? 'HTTP_ERROR',
      message: body?.error?.message ?? error.message ?? 'Permintaan gagal diproses',
      requestId: body?.meta?.requestId
    })
  }
  return new ApiClientError({
    status: 500,
    code: 'UNKNOWN_CLIENT_ERROR',
    message: 'Terjadi gangguan koneksi pada klien'
  })
}

export function unwrapApiResponse<T>(response: AxiosResponse<ApiResponse<T>>): T {
  const payload = response.data
  if (!payload.success) {
    throw new ApiClientError({
      status: response.status,
      code: payload.error.code,
      message: payload.error.message,
      requestId: payload.meta.requestId
    })
  }
  return payload.data
}
