'use client'

import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { normalizeNotificationFilters } from '../api/notifications.api'
import type { NotificationListFilters, NotificationListResult } from '../types'

type Snapshots = Array<[QueryKey, NotificationListResult | undefined]>

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  lists: (workspaceId: string) => ['notifications', workspaceId, 'list'] as const,
  list: (workspaceId: string, filters?: NotificationListFilters) =>
    [...notificationQueryKeys.lists(workspaceId), normalizeNotificationFilters(filters)] as const,
  pulse: (workspaceId: string) => ['notifications', workspaceId, 'pulse'] as const,
  preferences: () => ['notifications', 'preferences'] as const
}

export const everyNotificationList = {
  queryKey: notificationQueryKeys.all,
  predicate: (query: { queryKey: QueryKey }) => query.queryKey[2] === 'list'
}

function isUnreadOnlyQueryKey(queryKey: QueryKey): boolean {
  const params = queryKey[3] as Record<string, unknown> | undefined
  return params?.unreadOnly === 'true'
}

export function applyOptimisticReadOne(
  queryClient: QueryClient,
  id: string,
  nowIso: string
): Snapshots {
  const previous = queryClient.getQueriesData<NotificationListResult>(everyNotificationList)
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

export function applyOptimisticReadAll(queryClient: QueryClient, nowIso: string): Snapshots {
  const previous = queryClient.getQueriesData<NotificationListResult>(everyNotificationList)
  for (const [queryKey, data] of previous) {
    if (!data) continue
    const nextItems = isUnreadOnlyQueryKey(queryKey)
      ? data.items.filter((item) => item.requiresAction)
      : data.items.map((item) =>
          item.readAt === null && !item.requiresAction ? { ...item, readAt: nowIso } : item
        )
    queryClient.setQueryData<NotificationListResult>(queryKey, {
      ...data,
      items: nextItems,
      unreadCount: data.items.filter((item) => item.requiresAction).length
    })
  }
  return previous
}

export function restoreSnapshots(queryClient: QueryClient, snapshots: Snapshots | undefined): void {
  if (!snapshots) return
  for (const [queryKey, data] of snapshots) {
    queryClient.setQueryData(queryKey, data)
  }
}
