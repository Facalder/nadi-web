import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { getPublicEnv } from '@/shared/env'
import { showApiErrorToast } from './api-feedback'
import { normalizeApiError } from './axios'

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
        retry: publicEnv.NEXT_PUBLIC_QUERY_RETRY_COUNT,
        refetchOnWindowFocus: false
      }
    }
  })
}
