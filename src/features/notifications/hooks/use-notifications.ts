'use client'

import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  broadcastNotificationSync,
  notifySuccess,
  SUPPRESS_GLOBAL_ERROR_TOAST
} from '@/lib/api-feedback'
import {
  fetchNotificationPreferences,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences
} from '../api/notifications.api'
import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'
import { normalizeDashboardSubpath, parseDashboardPath } from '@/shared/routes'
import type { NotificationItem, NotificationListFilters, NotificationListResult } from '../types'
import {
  applyOptimisticReadAll,
  applyOptimisticReadOne,
  everyNotificationList,
  notificationQueryKeys,
  restoreSnapshots
} from './notification-cache'

export function useNotificationsQuery(
  workspaceId: string | undefined,
  enabled = true,
  filters?: NotificationListFilters
) {
  return useQuery<NotificationListResult>({
    queryKey: notificationQueryKeys.list(workspaceId ?? '', filters),
    queryFn: ({ signal }) => fetchNotifications(filters, signal),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === workspaceId ? previous : undefined,
    enabled: enabled && Boolean(workspaceId),
    meta: SUPPRESS_GLOBAL_ERROR_TOAST
  })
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
        item.requiresAction ||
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
  const revert = (previous: ReturnType<typeof applyOptimisticReadOne> | undefined) => {
    restoreSnapshots(queryClient, previous)
    void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all })
  }
  return {
    markRead: useMutation({
      mutationFn: markNotificationRead,
      onMutate: async (id) => {
        await queryClient.cancelQueries(everyNotificationList)
        return applyOptimisticReadOne(queryClient, id, new Date().toISOString())
      },
      onError: (_err, _id, previous) => revert(previous),
      onSuccess: () => broadcastNotificationSync()
    }),
    markAllRead: useMutation({
      mutationFn: markAllNotificationsRead,
      onMutate: async () => {
        await queryClient.cancelQueries(everyNotificationList)
        return applyOptimisticReadAll(queryClient, new Date().toISOString())
      },
      onError: (_err, _vars, previous) => revert(previous),
      onSuccess: () => broadcastNotificationSync()
    }),
    savePreferences: useMutation({
      mutationFn: updateNotificationPreferences,
      onSuccess: (saved) => {
        queryClient.setQueryData(notificationQueryKeys.preferences(), saved)
        notifySuccess('Preferensi notifikasi disimpan.')
        broadcastNotificationSync()
      }
    })
  }
}
