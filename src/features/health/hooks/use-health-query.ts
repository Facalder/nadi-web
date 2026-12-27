'use client'

import { useQuery } from '@tanstack/react-query'
import { fetchSystemHealth } from '../api/health.api'

export const healthQueryKey = ['system', 'health'] as const

export function useHealthQuery() {
  return useQuery({
    queryKey: healthQueryKey,
    queryFn: ({ signal }) => fetchSystemHealth(signal),
    meta: { suppressGlobalErrorToast: true }
  })
}
