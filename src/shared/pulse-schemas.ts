import { getPublicEnv } from './env'
import type { WorkspaceStatus } from './enums'
import type { AdminAlertPulseDto } from './monitoring-schemas'
import type { Permission } from './permissions'
import { isOperationalSubpath, parseDashboardPath } from './routes'

export const PULSE_FAST_MS = getPublicEnv().NEXT_PUBLIC_PULSE_FAST_MS
export const PULSE_NORMAL_MS = getPublicEnv().NEXT_PUBLIC_PULSE_NORMAL_MS
export const PULSE_HIDDEN_MS = getPublicEnv().NEXT_PUBLIC_PULSE_HIDDEN_MS

export type PulseAuthDto = {
  authenticated: true
  userId: string
  workspaceId: string | null
  workspaceStatus: WorkspaceStatus | null
  roleId: string | null
  permissionsFingerprint: string
}

export type PulseNotificationsDto = {
  unreadCount: number
  latestId: string | null
}

export type PulseKitchenDto = {
  marker: string
}

export type AppPulseDto = {
  ts: number
  auth: PulseAuthDto
  notifications: PulseNotificationsDto | null
  kitchen: PulseKitchenDto | null
  adminAlerts?: AdminAlertPulseDto | null
}

export type AppPulseDiff = {
  authChanged: boolean
  notificationsChanged: boolean
  notificationArrived: boolean
  kitchenChanged: boolean
  adminAlertsChanged: boolean
}

export type PulseAuthSnapshot = {
  userId: string
  workspaceId: string | null
  workspaceStatus: WorkspaceStatus | null
  roleId: string | null
  permissionsFingerprint: string
}

export function computePermissionsFingerprint(permissions: readonly Permission[]): string {
  const unique = Array.from(new Set(permissions)).sort((a, b) => a.localeCompare(b))
  const serialized = unique.join(',')
  let hash = 0x811c9dc5
  for (let i = 0; i < serialized.length; i += 1) {
    hash ^= serialized.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `${unique.length}:${hash.toString(16).padStart(8, '0')}`
}

export function resolvePulseIntervalMs(params: {
  pathname: string
  kitchenAlarmActive: boolean
  isHidden: boolean
}): number {
  const env = getPublicEnv()
  if (params.isHidden) return env.NEXT_PUBLIC_PULSE_HIDDEN_MS
  const { subpath } = parseDashboardPath(params.pathname)
  if (isOperationalSubpath(subpath) || params.kitchenAlarmActive) {
    return env.NEXT_PUBLIC_PULSE_FAST_MS
  }
  return env.NEXT_PUBLIC_PULSE_NORMAL_MS
}

export function hasPulseAuthChanged(
  prev: PulseAuthSnapshot | null,
  next: PulseAuthSnapshot
): boolean {
  if (!prev) return false
  return (
    prev.userId !== next.userId ||
    prev.workspaceId !== next.workspaceId ||
    prev.workspaceStatus !== next.workspaceStatus ||
    prev.roleId !== next.roleId ||
    prev.permissionsFingerprint !== next.permissionsFingerprint
  )
}

export function diffAppPulse(prev: AppPulseDto | null, next: AppPulseDto): AppPulseDiff {
  if (!prev) {
    return {
      authChanged: false,
      notificationsChanged: false,
      notificationArrived: false,
      kitchenChanged: false,
      adminAlertsChanged: false
    }
  }
  const authChanged = hasPulseAuthChanged(prev.auth, next.auth)
  const notificationsAvailable = next.notifications !== null
  const notificationArrived =
    notificationsAvailable && prev.notifications?.latestId !== next.notifications?.latestId
  const notificationsChanged =
    notificationArrived ||
    (notificationsAvailable && prev.notifications?.unreadCount !== next.notifications?.unreadCount)
  const kitchenChanged = next.kitchen !== null && prev.kitchen?.marker !== next.kitchen.marker
  const prevAlerts = prev.adminAlerts ?? null
  const nextAlerts = next.adminAlerts ?? null
  const adminAlertsChanged =
    nextAlerts !== null &&
    (prevAlerts?.marker !== nextAlerts.marker || prevAlerts?.unseenCount !== nextAlerts.unseenCount)
  return {
    authChanged,
    notificationsChanged,
    notificationArrived,
    kitchenChanged,
    adminAlertsChanged
  }
}
