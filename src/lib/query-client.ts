import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiClientError } from '@/shared/api-error'
import { getPublicEnv } from '@/shared/env'
import { showApiErrorToast } from './api-feedback'
import { normalizeApiError } from './axios'

function shouldRetryQuery(failureCount: number, error: unknown, maxRetries: number): boolean {
  if (failureCount >= maxRetries) {
    return false
  }
  const normalized = error instanceof ApiClientError ? error : normalizeApiError(error)
  if (normalized.status >= 400 && normalized.status < 500) {
    return normalized.status === 408 || normalized.status === 429
  }
  return true
}

export function makeQueryClient(): QueryClient {
  const publicEnv = getPublicEnv()

  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        const meta = query.meta as { suppressGlobalErrorToast?: boolean } | undefined
        if (meta?.suppressGlobalErrorToast) {
          return
        }
        showApiErrorToast(normalizeApiError(error))
      }
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        const meta = mutation.meta as { suppressGlobalErrorToast?: boolean } | undefined
        if (meta?.suppressGlobalErrorToast) {
          return
        }
        showApiErrorToast(normalizeApiError(error))
      }
    }),
    defaultOptions: {
      queries: {
        staleTime: publicEnv.NEXT_PUBLIC_QUERY_STALE_TIME_MS,
        retry: (failureCount, error) =>
          shouldRetryQuery(failureCount, error, publicEnv.NEXT_PUBLIC_QUERY_RETRY_COUNT),
        refetchOnWindowFocus: false
      }
    }
  })
}
