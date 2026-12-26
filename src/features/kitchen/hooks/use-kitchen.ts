'use client'

import { useEffect, useRef } from 'react'
import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient
} from '@tanstack/react-query'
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
import type { KitchenOrderItem, KitchenStageStatus } from '../types'
import { findKitchenOrder, placeKitchenOrder, type KitchenFeeds } from './kitchen-feeds'

export const kitchenQueryKeys = {
  all: ['kitchen'] as const,
  pulse: () => [...kitchenQueryKeys.all, 'pulse'] as const,
  feeds: () => [...kitchenQueryKeys.all, 'feed'] as const,
  queue: () => [...kitchenQueryKeys.feeds(), 'queue'] as const,
  recent: () => [...kitchenQueryKeys.feeds(), 'recent'] as const,
  voided: () => [...kitchenQueryKeys.feeds(), 'voided'] as const,
  products: () => [...kitchenQueryKeys.all, 'products'] as const
}

const STATUS_MUTATION_KEY = ['kitchen-status'] as const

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

type StatusChange = { txId: string; status: KitchenStageStatus }

function readFeeds(queryClient: QueryClient): KitchenFeeds {
  return {
    queue: queryClient.getQueryData<KitchenOrderItem[]>(kitchenQueryKeys.queue()) ?? [],
    recent: queryClient.getQueryData<KitchenOrderItem[]>(kitchenQueryKeys.recent()) ?? []
  }
}

function writeOrder(queryClient: QueryClient, order: KitchenOrderItem) {
  const feeds = placeKitchenOrder(readFeeds(queryClient), order)
  queryClient.setQueryData(kitchenQueryKeys.queue(), feeds.queue)
  queryClient.setQueryData(kitchenQueryKeys.recent(), feeds.recent)
}

function refreshAfterStatusChange(queryClient: QueryClient) {
  if (queryClient.isMutating({ mutationKey: STATUS_MUTATION_KEY }) > 1) return
  for (const queryKey of [kitchenQueryKeys.all, ['notifications'], ['pos'], ['finance']]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

export function useKitchenPendingIds(): ReadonlySet<string> {
  const ids = useMutationState({
    filters: { mutationKey: STATUS_MUTATION_KEY, status: 'pending' },
    select: (mutation) => (mutation.state.variables as StatusChange).txId
  })
  return new Set(ids)
}

export function useKitchenStatusMutation() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationKey: STATUS_MUTATION_KEY,
    mutationFn: (vars: StatusChange) => updateKitchenOrderStatus(vars.txId, vars.status),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: kitchenQueryKeys.feeds() })
      const previous = findKitchenOrder(readFeeds(queryClient), vars.txId)
      if (previous) writeOrder(queryClient, { ...previous, fulfillmentStatus: vars.status })
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) writeOrder(queryClient, context.previous)
    },
    onSuccess: (_data, vars) => {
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
    },
    onSettled: () => refreshAfterStatusChange(queryClient)
  })
  return mutation
}
