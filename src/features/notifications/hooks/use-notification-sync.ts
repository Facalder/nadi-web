'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  NOTIFICATION_SYNC_CHANNEL,
  notifyInfo,
  notifyWarning,
  SUPPRESS_GLOBAL_ERROR_TOAST
} from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import type { NotificationCategory } from '@/shared/enums'
import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'
import { fetchNotificationPulse } from '../api/notifications.api'
import type { NotificationItem } from '../types'
import { notificationQueryKeys } from './notification-cache'
import { playNotificationSound, shouldPlaySound } from './notification-sound'
import { registerNotificationServiceWorker, showOsNotification } from './os-notifications'

const VISIBLE_PULSE_MS = 10_000
const HIDDEN_PULSE_MS = 60_000
const MAX_OS_BURST = 2

const TOAST_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  pos_kitchen: 'Notifikasi Dapur',
  ai_approval: 'Notifikasi Asisten',
  stock_alert: 'Peringatan Stok',
  import: 'Impor Data',
  system: 'Sistem Toko'
}

export function useNotificationSync(workspaceId: string | undefined): void {
  const queryClient = useQueryClient()
  const lastRef = useRef<{ workspaceId: string; latestId: string | null; count: number } | null>(
    null
  )
  const enabled = Boolean(workspaceId)

  const pulse = useQuery({
    queryKey: notificationQueryKeys.pulse(workspaceId ?? ''),
    queryFn: ({ signal }) => fetchNotificationPulse(signal),
    enabled,
    refetchInterval: () =>
      document.visibilityState === 'hidden' ? HIDDEN_PULSE_MS : VISIBLE_PULSE_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    meta: SUPPRESS_GLOBAL_ERROR_TOAST
  })

  useEffect(() => {
    if (!enabled) return
    void registerNotificationServiceWorker()
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(NOTIFICATION_SYNC_CHANNEL)
    const handleSync = () => {
      for (const queryKey of [notificationQueryKeys.all, ['approvals'], ['chat']]) {
        void queryClient.invalidateQueries({ queryKey })
      }
    }
    channel.addEventListener('message', handleSync)
    return () => {
      channel.removeEventListener('message', handleSync)
      channel.close()
    }
  }, [enabled, queryClient])

  useEffect(() => {
    if (!workspaceId || !pulse.data) return
    const last = lastRef.current
    const next = { workspaceId, latestId: pulse.data.latestId, count: pulse.data.unreadCount }
    lastRef.current = next
    if (!last || last.workspaceId !== workspaceId) return
    const arrived = last.latestId !== next.latestId
    if (!arrived && last.count === next.count) return
    void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.lists(workspaceId) })
    if (arrived) {
      void queryClient.invalidateQueries({ queryKey: ['approvals'] })
      void queryClient.invalidateQueries({ queryKey: ['chat'] })
      void queryClient.invalidateQueries({ queryKey: ['overview'] })
    }
  }, [workspaceId, pulse.data, queryClient])
}

export function useNotificationToasts(
  workspaceId: string | undefined,
  items: readonly NotificationItem[] | undefined
): void {
  const router = useRouter()
  const seenRef = useRef<{ workspaceId: string; ids: Set<string> } | null>(null)

  useEffect(() => {
    if (!workspaceId || !items) return
    const seen = seenRef.current
    if (!seen || seen.workspaceId !== workspaceId) {
      seenRef.current = { workspaceId, ids: new Set(items.map((item) => item.id)) }
      return
    }
    const fresh = items.filter((item) => item.readAt === null && !seen.ids.has(item.id))
    for (const item of items) {
      seen.ids.add(item.id)
    }
    const categories = fresh.map((item) => item.category)
    if (shouldPlaySound(categories, window.location.pathname)) {
      void playNotificationSound()
    }
    fresh.forEach((item, index) => {
      const actionUrl = isSafeInternalActionUrl(item.actionUrl) ? item.actionUrl : null
      const groupOpts = {
        category: `notif:${item.category}`,
        categoryLabel: TOAST_CATEGORY_LABELS[item.category],
        ...(actionUrl ? { action: { label: 'Buka', onClick: () => router.push(actionUrl) } } : {})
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
  }, [workspaceId, items, router])
}
