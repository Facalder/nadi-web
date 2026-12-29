'use client'

import { skipToken, useQuery } from '@tanstack/react-query'
import type { AdminAlertPulseDto } from '@/shared/monitoring-schemas'

export const adminAlertPulseQueryKey = ['admin', 'alert-pulse'] as const

export function useAdminAlertPulse(): AdminAlertPulseDto | undefined {
  return useQuery<AdminAlertPulseDto>({
    queryKey: adminAlertPulseQueryKey,
    queryFn: skipToken
  }).data
}
