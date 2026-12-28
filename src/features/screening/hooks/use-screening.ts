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
  const [executedIds, setExecutedIds] = useState<readonly string[]>([])
  const mutation = useMutation({
    mutationFn: proposeFinding,
    onSuccess: async (data, findingId) => {
      setSentIds((ids) => [...ids, findingId])
      if (data.executed) {
        setExecutedIds((ids) => [...ids, findingId])
        toast.success('Belanja stok otomatis berhasil dibuat.')
      } else {
        toast.success('Saran dikirim ke Perlu Keputusan.')
      }
      broadcastNotificationSync()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['approvals'] }),
        queryClient.invalidateQueries({ queryKey: screeningQueryKeys.all }),
        ...(data.executed
          ? [
              queryClient.invalidateQueries({ queryKey: ['catalog'] }),
              queryClient.invalidateQueries({ queryKey: ['planning'] })
            ]
          : [])
      ])
    }
  })
  return { sentIds, executedIds, propose: mutation.mutate, pending: mutation.isPending }
}
