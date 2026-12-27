import { toast, type ToastOptions } from '@/lib/toast'
import { normalizeOperationalError } from '@/shared/api-error'

export const SUPPRESS_GLOBAL_ERROR_TOAST = { suppressGlobalErrorToast: true } as const

export function showApiErrorToast(error: unknown): void {
  const normalized = normalizeOperationalError(error)
  toast.error(normalized.message, {
    ...(normalized.description ? { description: normalized.description } : {}),
    category: 'api_error',
    categoryLabel: 'Kendala permintaan'
  })
}

export function notifySuccess(
  message: string,
  description?: string,
  options?: Pick<ToastOptions, 'category' | 'categoryLabel' | 'action'>
): void {
  toast.success(message, {
    ...(description ? { description } : {}),
    ...options
  })
}

export function notifyInfo(
  message: string,
  description?: string,
  options?: Pick<ToastOptions, 'category' | 'categoryLabel' | 'action'>
): void {
  toast.info(message, {
    ...(description ? { description } : {}),
    ...options
  })
}

export const NOTIFICATION_SYNC_CHANNEL = 'nadi:notifications'

export function broadcastNotificationSync(): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return
  try {
    const channel = new BroadcastChannel(NOTIFICATION_SYNC_CHANNEL)
    channel.postMessage({ type: 'sync', ts: Date.now() })
    channel.close()
  } catch {
    return
  }
}

export function notifyWarning(
  message: string,
  description?: string,
  options?: Pick<ToastOptions, 'category' | 'categoryLabel' | 'action'>
): void {
  toast.warning(message, {
    ...(description ? { description } : {}),
    ...options
  })
}
