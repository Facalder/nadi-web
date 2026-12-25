'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  fetchNotificationPreferences,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences
} from '../api/notifications.api'

const POLL_INTERVAL_MS = 30000
const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationQueryKeys.all, 'list'] as const,
  preferences: () => [...notificationQueryKeys.all, 'preferences'] as const
}

export function useNotificationsQuery(enabled = true) {
  return useQuery({
    queryKey: notificationQueryKeys.list(),
    queryFn: ({ signal }) => fetchNotifications(signal),
    refetchInterval: POLL_INTERVAL_MS,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useNotificationPreferencesQuery(enabled = true) {
  return useQuery({
    queryKey: notificationQueryKeys.preferences(),
    queryFn: ({ signal }) => fetchNotificationPreferences(signal),
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useNotificationMutations() {
  const queryClient = useQueryClient()
  const refreshList = () =>
    queryClient.invalidateQueries({ queryKey: notificationQueryKeys.list() })
  return {
    markRead: useMutation({ mutationFn: markNotificationRead, onSuccess: refreshList }),
    markAllRead: useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refreshList }),
    savePreferences: useMutation({
      mutationFn: updateNotificationPreferences,
      onSuccess: async (saved) => {
        queryClient.setQueryData(notificationQueryKeys.preferences(), saved)
        toast.success('Preferensi notifikasi disimpan.')
        await refreshList()
      }
    })
  }
}
