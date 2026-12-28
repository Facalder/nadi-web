import type { QueryClient } from '@tanstack/react-query'

export function invalidateAfterDecision(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries()
}
