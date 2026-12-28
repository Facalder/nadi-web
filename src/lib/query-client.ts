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

function isAuthStateInvalidationError(error: ApiClientError): boolean {
  return (
    error.status === 401 ||
    error.code === 'USER_BANNED' ||
    error.code === 'PASSWORD_CHANGE_REQUIRED'
  )
}

export function makeQueryClient(): QueryClient {
  const publicEnv = getPublicEnv()
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        const normalized = normalizeApiError(error)
        const isAuthMeQuery = query.queryKey[0] === 'auth' && query.queryKey[1] === 'me'
        if (!isAuthMeQuery && isAuthStateInvalidationError(normalized)) {
          void queryClient.invalidateQueries({ queryKey: ['auth'] })
        }
        const meta = query.meta as { suppressGlobalErrorToast?: boolean } | undefined
        if (meta?.suppressGlobalErrorToast) {
          return
        }
        showApiErrorToast(normalized)
      }
    }),
    mutationCache: new MutationCache({
      onSuccess: () => {
        void queryClient.invalidateQueries({ refetchType: 'none' })
      },
      onError: (error, _variables, _context, mutation) => {
        const normalized = normalizeApiError(error)
        if (isAuthStateInvalidationError(normalized)) {
          void queryClient.invalidateQueries({ queryKey: ['auth'] })
        }
        const meta = mutation.meta as { suppressGlobalErrorToast?: boolean } | undefined
        if (meta?.suppressGlobalErrorToast) {
          return
        }
        showApiErrorToast(normalized)
      }
    }),
    defaultOptions: {
      queries: {
        staleTime: publicEnv.NEXT_PUBLIC_QUERY_STALE_TIME_MS,
        gcTime: 30 * 60 * 1000,
        retry: (failureCount, error) =>
          shouldRetryQuery(failureCount, error, publicEnv.NEXT_PUBLIC_QUERY_RETRY_COUNT),
        refetchOnWindowFocus: true
      }
    }
  })
  return queryClient
}
