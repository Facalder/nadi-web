'use client'

import { useQuery } from '@tanstack/react-query'
import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse } from '@/shared/api-contract'
import type { ClientErrorCode, PublicPlatformStatusDto } from '@/shared/platform-schemas'
import { API_ROUTES } from '@/shared/routes'

export const platformStatusQueryKey = ['platform', 'status'] as const

const reportedClientErrors = new Set<string>()
const MAX_CLIENT_ERROR_REPORTS = 5

export async function fetchPlatformStatus(signal?: AbortSignal): Promise<PublicPlatformStatusDto> {
  const response = await apiClient.get<ApiResponse<PublicPlatformStatusDto>>(
    `${API_ROUTES.PLATFORM}/status`,
    { signal }
  )
  return unwrapApiResponse(response)
}

export function usePlatformStatusQuery(options?: {
  enabled?: boolean
  pollIntervalMs?: number | false | ((data: PublicPlatformStatusDto | undefined) => number | false)
}) {
  return useQuery({
    queryKey: platformStatusQueryKey,
    queryFn: ({ signal }) => fetchPlatformStatus(signal),
    enabled: options?.enabled ?? true,
    staleTime: 25_000,
    gcTime: 10 * 60_000,
    retry: 0,
    refetchOnWindowFocus: true,
    refetchInterval:
      typeof options?.pollIntervalMs === 'function'
        ? (query) =>
            (
              options.pollIntervalMs as (
                data: PublicPlatformStatusDto | undefined
              ) => number | false
            )(query.state.data)
        : (options?.pollIntervalMs ?? false),
    refetchIntervalInBackground: false,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function extractErrorDigest(error: unknown): string | null {
  if (
    error &&
    typeof error === 'object' &&
    'digest' in error &&
    typeof error.digest === 'string' &&
    error.digest.trim().length > 0
  ) {
    return error.digest.trim().slice(0, 64)
  }
  return null
}

export function isChunkLoadFailure(error: unknown): boolean {
  if (!error) return false
  const name =
    typeof error === 'object' && 'name' in error && typeof error.name === 'string' ? error.name : ''
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message
        : typeof error === 'string'
          ? error
          : ''
  if (name === 'ChunkLoadError') return true
  return /ChunkLoadError|Loading chunk \d+ failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    message
  )
}

function sanitizeClientRoute(rawPath: string): string {
  const base = rawPath.split('?')[0]?.trim() || '/'
  const cleaned = base
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replace(/\/\d+(?=\/|$)/g, '/:id')
    .replace(/[^a-zA-Z0-9/_:-]/g, '')
    .slice(0, 120)
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`
}

export function reportClientErrorSafe(params: {
  code: ClientErrorCode
  routePattern: string
  digest?: string | null
}): void {
  if (typeof window === 'undefined') return
  if (reportedClientErrors.size >= MAX_CLIENT_ERROR_REPORTS) return
  const safeRoute = sanitizeClientRoute(params.routePattern)
  const safeDigest =
    params.digest && /^[a-zA-Z0-9_-]{1,64}$/.test(params.digest) ? params.digest : undefined
  const key = `${params.code}:${safeRoute}:${safeDigest ?? ''}`
  if (reportedClientErrors.has(key)) return
  reportedClientErrors.add(key)

  void apiClient
    .post(`${API_ROUTES.TELEMETRY}/client-error`, {
      code: params.code,
      routePattern: safeRoute,
      ...(safeDigest ? { digest: safeDigest } : {}),
      count: 1
    })
    .catch(() => undefined)
}
