'use client'

import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { adminAlertPulseQueryKey } from '@/lib/admin-alert-pulse'
import { apiClient, normalizeApiError, unwrapApiResponse } from '@/lib/axios'
import {
  createPulseCoordinator,
  type PulseChannelAdapter,
  type PulseCoordinator,
  type PulseLeaderMessage
} from '@/lib/pulse-channel'
import { safeStorage } from '@/lib/safe-storage'
import type { ApiResponse } from '@/shared/api-contract'
import type { Permission } from '@/shared/permissions'
import { hasPermission } from '@/shared/permissions'
import {
  diffAppPulse,
  hasPulseAuthChanged,
  resolvePulseIntervalMs,
  type AppPulseDto,
  type PulseAuthSnapshot
} from '@/shared/pulse-schemas'
import { API_ROUTES } from '@/shared/routes'

function createBrowserPulseChannel(workspaceId: string): PulseChannelAdapter | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null
  }
  try {
    const channel = new BroadcastChannel(`nadi:pulse:${workspaceId}`)
    return {
      postMessage: (message) => channel.postMessage(message),
      onMessage: (handler) => {
        const listener = (event: MessageEvent<unknown>) => {
          const data = event.data as Partial<PulseLeaderMessage> | null
          if (!data || typeof data !== 'object' || typeof data.type !== 'string') return
          if (typeof data.tabId !== 'string' || typeof data.ts !== 'number') return
          handler(data as PulseLeaderMessage)
        }
        channel.addEventListener('message', listener)
        return () => channel.removeEventListener('message', listener)
      },
      close: () => channel.close()
    }
  } catch {
    return null
  }
}

async function fetchAppPulse(signal?: AbortSignal): Promise<AppPulseDto> {
  const response = await apiClient.get<ApiResponse<AppPulseDto>>(API_ROUTES.PULSE, { signal })
  return unwrapApiResponse(response)
}

const MIN_FOCUS_POLL_GAP_MS = 3_000

function isAuthInvalidationStatus(status: number, code: string): boolean {
  return status === 401 || code === 'USER_BANNED' || code === 'PASSWORD_CHANGE_REQUIRED'
}

let fallbackTabSeq = 0

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  fallbackTabSeq += 1
  return `${Date.now()}-${fallbackTabSeq.toString(36)}`
}

function isKitchenAlarmEnabled(permissions: readonly Permission[]): boolean {
  return hasPermission(permissions, 'pos:kitchen') && safeStorage.get('kitchen_sound') !== 'false'
}

function applyPulseInvalidations(
  queryClient: QueryClient,
  workspaceId: string | undefined,
  prev: AppPulseDto | null,
  next: AppPulseDto,
  authSnapshot: PulseAuthSnapshot | null
): void {
  const diff = diffAppPulse(prev, next)
  const initialAuthDrift = prev === null && hasPulseAuthChanged(authSnapshot, next.auth)
  if (diff.authChanged || initialAuthDrift) {
    void queryClient.invalidateQueries({ queryKey: ['auth'] })
  }
  if (workspaceId && diff.notificationsChanged) {
    void queryClient.invalidateQueries({ queryKey: ['notifications', workspaceId, 'list'] })
  }
  if (workspaceId && diff.notificationArrived) {
    void queryClient.invalidateQueries({ queryKey: ['approvals'] })
    void queryClient.invalidateQueries({ queryKey: ['chat'] })
    void queryClient.invalidateQueries({ queryKey: ['overview'] })
  }
  if (workspaceId && diff.kitchenChanged) {
    void queryClient.invalidateQueries({ queryKey: ['kitchen', 'feed'] })
  }
  if (next.adminAlerts) {
    queryClient.setQueryData(adminAlertPulseQueryKey, next.adminAlerts)
  }
  if (diff.adminAlertsChanged) {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'monitoring'] })
  }
}

export type UseAppPulseParams = {
  enabled: boolean
  workspaceId: string | undefined
  pathname: string
  permissions: readonly Permission[]
  authSnapshot: PulseAuthSnapshot | null
}

export function useAppPulse(params: UseAppPulseParams): void {
  const { enabled, workspaceId, pathname, permissions, authSnapshot } = params
  const queryClient = useQueryClient()
  const coordinatorRef = useRef<PulseCoordinator | null>(null)
  const lastPulseRef = useRef<AppPulseDto | null>(null)
  const authSnapshotRef = useRef<PulseAuthSnapshot | null>(authSnapshot)
  const permissionsRef = useRef<readonly Permission[]>(permissions)
  const pathnameRef = useRef(pathname)
  const lastPollAtRef = useRef(0)

  useEffect(() => {
    authSnapshotRef.current = authSnapshot
    permissionsRef.current = permissions
    pathnameRef.current = pathname
  }, [authSnapshot, pathname, permissions])

  const computeInterval = () =>
    resolvePulseIntervalMs({
      pathname: pathnameRef.current,
      kitchenAlarmActive: isKitchenAlarmEnabled(permissionsRef.current),
      isHidden: typeof document !== 'undefined' && document.visibilityState === 'hidden'
    })

  useEffect(() => {
    if (!enabled) return
    lastPulseRef.current = null
    const channel = createBrowserPulseChannel(workspaceId ?? 'global')
    let abortController: AbortController | null = null

    const applyPayload = (payload: AppPulseDto) => {
      const prev = lastPulseRef.current
      lastPulseRef.current = payload
      applyPulseInvalidations(queryClient, workspaceId, prev, payload, authSnapshotRef.current)
    }

    const pollOnce = () => {
      abortController?.abort()
      const controller = new AbortController()
      abortController = controller
      lastPollAtRef.current = Date.now()
      void fetchAppPulse(controller.signal)
        .then((payload) => {
          if (controller.signal.aborted) return
          coordinator.broadcastData(payload)
          applyPayload(payload)
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          const normalized = normalizeApiError(error)
          if (isAuthInvalidationStatus(normalized.status, normalized.code)) {
            coordinator.broadcastAuthError()
            void queryClient.invalidateQueries({ queryKey: ['auth'] })
          }
        })
    }

    const coordinator = createPulseCoordinator({
      tabId: createTabId(),
      initialIntervalMs: computeInterval(),
      channel,
      onPoll: pollOnce,
      onData: applyPayload,
      onAuthError: () => {
        void queryClient.invalidateQueries({ queryKey: ['auth'] })
      }
    })
    coordinatorRef.current = coordinator
    coordinator.start()

    const handleVisibility = () => {
      coordinator.updateInterval(computeInterval())
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastPollAtRef.current >= MIN_FOCUS_POLL_GAP_MS
      ) {
        coordinator.requestImmediatePoll()
      }
    }
    const handleFocus = () => {
      if (Date.now() - lastPollAtRef.current >= MIN_FOCUS_POLL_GAP_MS) {
        coordinator.requestImmediatePoll()
      }
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'kitchen_sound') {
        coordinator.updateInterval(computeInterval())
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleFocus)
    window.addEventListener('storage', handleStorage)

    return () => {
      abortController?.abort()
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('storage', handleStorage)
      coordinator.stop()
      channel?.close()
      coordinatorRef.current = null
    }
  }, [enabled, queryClient, workspaceId])

  useEffect(() => {
    const coordinator = coordinatorRef.current
    if (!coordinator) return
    coordinator.updateInterval(
      resolvePulseIntervalMs({
        pathname,
        kitchenAlarmActive: isKitchenAlarmEnabled(permissions),
        isHidden: typeof document !== 'undefined' && document.visibilityState === 'hidden'
      })
    )
  }, [pathname, permissions])
}
