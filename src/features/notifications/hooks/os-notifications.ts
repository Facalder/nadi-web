'use client'

import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'
import { ROUTES } from '@/shared/routes'
import type { NotificationItem } from '../types'

const OS_NOTIF_PREF_KEY = 'nadi:os-notif-enabled'
const SW_PATH = '/sw.js'

export type OsNotificationPermissionState = NotificationPermission | 'unsupported'

export function isOsNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getOsNotificationPermission(): OsNotificationPermissionState {
  if (!isOsNotificationSupported()) return 'unsupported'
  return window.Notification.permission
}

export function isOsNotificationEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(OS_NOTIF_PREF_KEY) !== 'false'
  } catch {
    return true
  }
}

export function setOsNotificationEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(OS_NOTIF_PREF_KEY, enabled ? 'true' : 'false')
  } catch {
    return
  }
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    const existing = await navigator.serviceWorker.getRegistration(SW_PATH)
    if (existing) return existing
    return await navigator.serviceWorker.register(SW_PATH, { scope: '/' })
  } catch {
    return null
  }
}

export async function requestOsNotificationPermission(): Promise<OsNotificationPermissionState> {
  if (!isOsNotificationSupported()) return 'unsupported'
  try {
    const permission = await window.Notification.requestPermission()
    if (permission === 'granted') {
      setOsNotificationEnabled(true)
      await registerNotificationServiceWorker()
    }
    return permission
  } catch {
    return getOsNotificationPermission()
  }
}

export async function showOsNotification(item: NotificationItem): Promise<void> {
  if (!isOsNotificationSupported()) return
  if (window.Notification.permission !== 'granted' || !isOsNotificationEnabled()) return

  const actionUrl = isSafeInternalActionUrl(item.actionUrl) ? item.actionUrl : ROUTES.DASHBOARD
  const options: NotificationOptions = {
    body: item.body.slice(0, 180),
    icon: '/nadipos-logo-mark.png',
    badge: '/nadipos-logo-mark.png',
    tag: `nadi:${item.eventKey}:${item.id}`,
    data: { actionUrl }
  }

  try {
    if ('serviceWorker' in navigator) {
      const registration = await registerNotificationServiceWorker()
      if (registration) {
        await registration.showNotification(item.title.slice(0, 100), options)
        return
      }
    }
    const notice = new window.Notification(item.title.slice(0, 100), options)
    notice.onclick = () => {
      window.focus()
      if (isSafeInternalActionUrl(actionUrl)) {
        window.location.assign(actionUrl)
      }
      notice.close()
    }
  } catch {
    return
  }
}
