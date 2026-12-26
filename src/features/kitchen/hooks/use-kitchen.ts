'use client'

import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { broadcastNotificationSync } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import {
  fetchKitchenProducts,
  fetchKitchenPulse,
  fetchKitchenQueue,
  fetchKitchenRecent,
  fetchKitchenVoided,
  updateKitchenOrderStatus
} from '../api/kitchen.api'
import type { KitchenStageStatus } from '../types'

export const kitchenQueryKeys = {
  all: ['kitchen'] as const,
  pulse: () => [...kitchenQueryKeys.all, 'pulse'] as const,
  feeds: () => [...kitchenQueryKeys.all, 'feed'] as const,
  queue: () => [...kitchenQueryKeys.feeds(), 'queue'] as const,
  recent: () => [...kitchenQueryKeys.feeds(), 'recent'] as const,
  voided: () => [...kitchenQueryKeys.feeds(), 'voided'] as const,
  products: () => [...kitchenQueryKeys.all, 'products'] as const
}

const PULSE_MS = 10_000
const FALLBACK_MS = 60_000
const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

const STAGE_TOAST: Record<KitchenStageStatus, string> = {
  queued: 'Pesanan dikembalikan ke Menunggu.',
  preparing: 'Pesanan dipindahkan ke Sedang Dibuat.',
  ready: 'Pesanan ditandai Siap Diambil.',
  completed: 'Pesanan selesai diserahkan.'
}

function useKitchenPulse(enabled: boolean) {
  const queryClient = useQueryClient()
  const lastRef = useRef<string | null>(null)
  const pulse = useQuery({
    queryKey: kitchenQueryKeys.pulse(),
    queryFn: ({ signal }) => fetchKitchenPulse(signal),
    enabled,
    refetchInterval: PULSE_MS,
    refetchOnWindowFocus: 'always',
    meta: SUPPRESS_TOAST
  })
  const marker = pulse.data?.marker

  useEffect(() => {
    if (marker === undefined) return
    const last = lastRef.current
    lastRef.current = marker
    if (last === null || last === marker) return
    void queryClient.invalidateQueries({ queryKey: kitchenQueryKeys.feeds() })
  }, [marker, queryClient])
}

export function useKitchenQueueQuery(enabled: boolean) {
  useKitchenPulse(enabled)
  return useQuery({
    queryKey: kitchenQueryKeys.queue(),
    queryFn: ({ signal }) => fetchKitchenQueue(signal),
    enabled,
    refetchInterval: FALLBACK_MS,
    meta: SUPPRESS_TOAST
  })
}

export function useKitchenRecentQuery(enabled: boolean) {
  return useQuery({
    queryKey: kitchenQueryKeys.recent(),
    queryFn: ({ signal }) => fetchKitchenRecent(signal),
    enabled,
    refetchInterval: FALLBACK_MS,
    meta: SUPPRESS_TOAST
  })
}

export function useKitchenVoidedQuery(enabled: boolean) {
  return useQuery({
    queryKey: kitchenQueryKeys.voided(),
    queryFn: ({ signal }) => fetchKitchenVoided(signal),
    enabled,
    refetchInterval: FALLBACK_MS,
    meta: SUPPRESS_TOAST
  })
}

export function useKitchenProductsQuery(enabled: boolean) {
  return useQuery({
    queryKey: kitchenQueryKeys.products(),
    queryFn: ({ signal }) => fetchKitchenProducts(signal),
    enabled,
    staleTime: 60_000,
    meta: SUPPRESS_TOAST
  })
}

export function useKitchenStatusMutation() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (vars: { txId: string; status: KitchenStageStatus }) =>
      updateKitchenOrderStatus(vars.txId, vars.status),
    onSuccess: async (_data, vars) => {
      toast.success(
        STAGE_TOAST[vars.status],
        vars.status === 'completed'
          ? {
              duration: 10_000,
              action: {
                label: 'Urungkan',
                onClick: () => mutation.mutate({ txId: vars.txId, status: 'ready' })
              }
            }
          : undefined
      )
      if (vars.status === 'ready' || vars.status === 'completed') {
        broadcastNotificationSync()
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: kitchenQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['pos'] }),
        queryClient.invalidateQueries({ queryKey: ['finance'] })
      ])
    }
  })
  return mutation
}
