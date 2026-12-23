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
    if (error.code === 'ECONNABORTED') {
      return new ApiClientError({
        status: 504,
        code: 'REQUEST_TIMEOUT',
        message: 'Waktu permintaan ke server habis. Silakan coba lagi.'
      })
    }
    if (!error.response) {
      return new ApiClientError({
        status: 503,
        code: 'NETWORK_ERROR',
        message: 'Gagal terhubung ke server. Periksa koneksi jaringan Anda.'
      })
    }
    const status = error.response.status
    const body = error.response.data as
      | (Partial<ApiErrorResponse> & { code?: string; message?: string })
      | undefined
    return new ApiClientError({
      status,
      code: body?.error?.code ?? body?.code ?? 'HTTP_ERROR',
      message: body?.error?.message ?? body?.message ?? 'Permintaan gagal diproses',
      requestId: body?.meta?.requestId,
      issues: body?.error?.issues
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
      requestId: payload.meta.requestId,
      issues: payload.error.issues
    })
  }
  return payload.data
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeApiError(error))
)
