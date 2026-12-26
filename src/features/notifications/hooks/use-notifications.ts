'use client'

import { useEffect, useRef } from 'react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey
} from '@tanstack/react-query'
import {
  broadcastNotificationSync,
  NOTIFICATION_SYNC_CHANNEL,
  notifyInfo,
  notifySuccess,
  notifyWarning,
  SUPPRESS_GLOBAL_ERROR_TOAST
} from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import {
  fetchNotificationPreferences,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeNotificationFilters,
  NOTIFICATIONS_STREAM_PATH,
  updateNotificationPreferences
} from '../api/notifications.api'
import type { NotificationCategory } from '@/shared/enums'
import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'
import { normalizeDashboardSubpath, parseDashboardPath } from '@/shared/routes'
import type { NotificationItem, NotificationListFilters, NotificationListResult } from '../types'
import { registerNotificationServiceWorker, showOsNotification } from './os-notifications'

const FALLBACK_POLL_MS = 60_000
const MAX_OS_BURST = 2

const TOAST_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  pos_kitchen: 'Notifikasi Dapur',
  ai_approval: 'Notifikasi Asisten',
  stock_alert: 'Peringatan Stok',
  import: 'Impor Data',
  system: 'Sistem Toko'
}

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationQueryKeys.all, 'list'] as const,
  list: (filters?: NotificationListFilters) =>
    [...notificationQueryKeys.lists(), normalizeNotificationFilters(filters)] as const,
  preferences: () => [...notificationQueryKeys.all, 'preferences'] as const
}

function invalidateGlobalNotificationState(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: notificationQueryKeys.lists() }),
    queryClient.invalidateQueries({ queryKey: ['approvals'] }),
    queryClient.invalidateQueries({ queryKey: ['overview'] })
  ])
}

function isUnreadOnlyQueryKey(queryKey: QueryKey): boolean {
  const params = queryKey[2] as Record<string, unknown> | undefined
  return params?.unreadOnly === 'true'
}

function applyOptimisticReadOne(
  queryClient: QueryClient,
  id: string,
  nowIso: string
): Array<[QueryKey, NotificationListResult | undefined]> {
  const previous = queryClient.getQueriesData<NotificationListResult>({
    queryKey: notificationQueryKeys.lists()
  })
  for (const [queryKey, data] of previous) {
    if (!data) continue
    const target = data.items.find((item) => item.id === id)
    const wasUnread = target ? target.readAt === null : true
    const nextItems = isUnreadOnlyQueryKey(queryKey)
      ? data.items.filter((item) => item.id !== id)
      : data.items.map((item) => (item.id === id ? { ...item, readAt: nowIso } : item))
    queryClient.setQueryData<NotificationListResult>(queryKey, {
      ...data,
      items: nextItems,
      unreadCount: wasUnread ? Math.max(0, data.unreadCount - 1) : data.unreadCount
    })
  }
  return previous
}

function applyOptimisticReadAll(
  queryClient: QueryClient,
  nowIso: string
): Array<[QueryKey, NotificationListResult | undefined]> {
  const previous = queryClient.getQueriesData<NotificationListResult>({
    queryKey: notificationQueryKeys.lists()
  })
  for (const [queryKey, data] of previous) {
    if (!data) continue
    const pendingApprovalCount = data.items.filter(
      (item) => item.readAt === null && item.eventKey === 'hitl.proposals_pending'
    ).length
    const nextItems = isUnreadOnlyQueryKey(queryKey)
      ? data.items.filter((item) => item.eventKey === 'hitl.proposals_pending')
      : data.items.map((item) =>
          item.readAt === null && item.eventKey !== 'hitl.proposals_pending'
            ? { ...item, readAt: nowIso }
            : item
        )
    queryClient.setQueryData<NotificationListResult>(queryKey, {
      ...data,
      items: nextItems,
      unreadCount: pendingApprovalCount
    })
  }
  return previous
}

function restoreSnapshots(
  queryClient: QueryClient,
  snapshots: Array<[QueryKey, NotificationListResult | undefined]> | undefined
): void {
  if (!snapshots) return
  for (const [queryKey, data] of snapshots) {
    queryClient.setQueryData(queryKey, data)
  }
}

export function useNotificationStream(enabled: boolean): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    void registerNotificationServiceWorker()

    const handleSync = () => {
      void invalidateGlobalNotificationState(queryClient)
    }

    const source =
      typeof EventSource !== 'undefined' ? new EventSource(NOTIFICATIONS_STREAM_PATH) : null
    source?.addEventListener('update', handleSync)

    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(NOTIFICATION_SYNC_CHANNEL)
        : null
    channel?.addEventListener('message', handleSync)

    return () => {
      source?.removeEventListener('update', handleSync)
      source?.close()
      channel?.removeEventListener('message', handleSync)
      channel?.close()
    }
  }, [enabled, queryClient])
}

export function useNotificationsQuery(enabled = true, filters?: NotificationListFilters) {
  const seenIdsRef = useRef<Set<string> | null>(null)
  const isDefaultFeed = !filters?.cursor && !filters?.q && !filters?.category && !filters?.severity

  const query = useQuery({
    queryKey: notificationQueryKeys.list(filters),
    queryFn: ({ signal }) => fetchNotifications(filters, signal),
    refetchInterval: FALLBACK_POLL_MS,
    placeholderData: keepPreviousData,
    enabled,
    meta: SUPPRESS_GLOBAL_ERROR_TOAST
  })

  useEffect(() => {
    if (!enabled || !isDefaultFeed || !query.data) return
    const items = query.data.items
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(items.map((item) => item.id))
      return
    }
    const freshUnread = items.filter(
      (item) => item.readAt === null && !seenIdsRef.current?.has(item.id)
    )
    for (const item of items) {
      seenIdsRef.current.add(item.id)
    }
    freshUnread.forEach((item, index) => {
      const groupOpts = {
        category: `notif:${item.category}`,
        categoryLabel: TOAST_CATEGORY_LABELS[item.category]
      }
      if (item.severity === 'critical') {
        toast.error(item.title, { description: item.body, ...groupOpts })
      } else if (item.severity === 'warning') {
        notifyWarning(item.title, item.body, groupOpts)
      } else {
        notifyInfo(item.title, item.body, groupOpts)
      }
      if (index < MAX_OS_BURST) {
        void showOsNotification(item)
      }
    })
  }, [enabled, isDefaultFeed, query.data])

  return query
}

export function useNotificationPreferencesQuery(enabled = true) {
  return useQuery({
    queryKey: notificationQueryKeys.preferences(),
    queryFn: ({ signal }) => fetchNotificationPreferences(signal),
    enabled,
    meta: SUPPRESS_GLOBAL_ERROR_TOAST
  })
}

export function useAutoReadVisitedNotifications(
  enabled: boolean,
  pathname: string,
  items: readonly NotificationItem[] | undefined,
  markRead: (id: string) => void
): void {
  const autoMarkedRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (!enabled || !items) return
    const currentSubpath = parseDashboardPath(pathname).subpath
    for (const item of items) {
      if (
        item.readAt !== null ||
        item.eventKey === 'hitl.proposals_pending' ||
        autoMarkedRef.current.has(item.id) ||
        !item.actionUrl ||
        !isSafeInternalActionUrl(item.actionUrl)
      ) {
        continue
      }
      try {
        const parsed = new URL(item.actionUrl, 'http://local')
        const tujuan = parsed.searchParams.get('tujuan')
        const targetSubpath = tujuan
          ? normalizeDashboardSubpath(tujuan)
          : parseDashboardPath(parsed.pathname).subpath
        if (targetSubpath && currentSubpath === targetSubpath) {
          autoMarkedRef.current.add(item.id)
          markRead(item.id)
        }
      } catch {
        continue
      }
    }
  }, [enabled, pathname, items, markRead])
}

export function useNotificationMutations() {
  const queryClient = useQueryClient()
  return {
    markRead: useMutation({
      mutationFn: markNotificationRead,
      onMutate: async (id) => {
        await queryClient.cancelQueries({ queryKey: notificationQueryKeys.lists() })
        return applyOptimisticReadOne(queryClient, id, new Date().toISOString())
      },
      onError: (_err, _id, previous) => restoreSnapshots(queryClient, previous),
      onSuccess: () => broadcastNotificationSync(),
      onSettled: () => invalidateGlobalNotificationState(queryClient)
    }),
    markAllRead: useMutation({
      mutationFn: markAllNotificationsRead,
      onMutate: async () => {
        await queryClient.cancelQueries({ queryKey: notificationQueryKeys.lists() })
        return applyOptimisticReadAll(queryClient, new Date().toISOString())
      },
      onError: (_err, _vars, previous) => restoreSnapshots(queryClient, previous),
      onSuccess: () => broadcastNotificationSync(),
      onSettled: () => invalidateGlobalNotificationState(queryClient)
    }),
    savePreferences: useMutation({
      mutationFn: updateNotificationPreferences,
      onSuccess: async (saved) => {
        queryClient.setQueryData(notificationQueryKeys.preferences(), saved)
        notifySuccess('Preferensi notifikasi disimpan.')
        broadcastNotificationSync()
        await invalidateGlobalNotificationState(queryClient)
      }
    })
  }
}
