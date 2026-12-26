'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import { fetchScreening, proposeFinding } from '../api/screening.api'

export const screeningQueryKeys = { all: ['screening'] as const }

export function useScreeningQuery() {
  return useQuery({
    queryKey: screeningQueryKeys.all,
    queryFn: ({ signal }) => fetchScreening(signal)
  })
}

export function useProposeFinding() {
  const queryClient = useQueryClient()
  const [sentIds, setSentIds] = useState<readonly string[]>([])
  const mutation = useMutation({
    mutationFn: proposeFinding,
    onSuccess: async (_data, findingId) => {
      setSentIds((ids) => [...ids, findingId])
      toast.success('Saran dikirim ke Perlu Keputusan.')
      broadcastNotificationSync()
      await queryClient.invalidateQueries({ queryKey: ['approvals'] })
    }
  })
  return { sentIds, propose: mutation.mutate, pending: mutation.isPending }
}
