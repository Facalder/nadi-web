'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SUPPRESS_GLOBAL_ERROR_TOAST } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import {
  cancelBroadcast,
  createBroadcast,
  fetchBroadcastOverview,
  sendBroadcastTest
} from '../api/admin.api'
import type { BroadcastDto, BroadcastOverviewDto } from '../types'
import { adminQueryKeys } from './use-admin'

const SENDING_POLL_MS = 15_000
const broadcastsKey = [...adminQueryKeys.all, 'broadcasts'] as const

export function useBroadcastOverviewQuery(enabled: boolean, suppressGlobalErrorToast = false) {
  return useQuery({
    queryKey: broadcastsKey,
    queryFn: ({ signal }) => fetchBroadcastOverview(signal),
    enabled,
    refetchInterval: (query) =>
      query.state.data?.items.some((item) => item.status === 'sending') ? SENDING_POLL_MS : false,
    refetchIntervalInBackground: false,
    meta: suppressGlobalErrorToast ? SUPPRESS_GLOBAL_ERROR_TOAST : undefined
  })
}

export function useBroadcastMutations() {
  const queryClient = useQueryClient()

  function upsertItem(updated: BroadcastDto) {
    queryClient.setQueryData<BroadcastOverviewDto>(broadcastsKey, (current) =>
      current
        ? {
            ...current,
            items: current.items.some((item) => item.id === updated.id)
              ? current.items.map((item) => (item.id === updated.id ? updated : item))
              : [updated, ...current.items]
          }
        : current
    )
    void queryClient.invalidateQueries({ queryKey: broadcastsKey })
  }

  return {
    sendTest: useMutation({
      mutationFn: sendBroadcastTest,
      onSuccess: (result) => toast.success(`Email uji dikirim ke ${result.sentTo}.`)
    }),
    create: useMutation({
      mutationFn: createBroadcast,
      onSuccess: (created) => {
        upsertItem(created)
        toast.success('Email masuk antrean pengiriman.')
      }
    }),
    cancel: useMutation({
      mutationFn: cancelBroadcast,
      onSuccess: (updated) => {
        upsertItem(updated)
        toast.success('Sisa pengiriman dihentikan.')
      }
    })
  }
}
