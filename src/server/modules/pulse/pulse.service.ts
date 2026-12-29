import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { getAdminAlertPulse } from '@/server/modules/monitoring/monitoring.service'
import { getActorNotificationPulse } from '@/server/modules/notifications/notifications.service'
import { getWorkspaceKitchenPulse } from '@/server/modules/pos/pos-shifts.service'
import { hasPermission } from '@/shared/permissions'
import { computePermissionsFingerprint } from '@/shared/pulse-schemas'
import type { AppPulseDto, PulseAuthDto } from './pulse.types'

function buildPulseAuth(actor: AuthActor): PulseAuthDto {
  const workspace = actor.workspace
  return {
    authenticated: true,
    userId: actor.userId,
    workspaceId: workspace?.workspaceId ?? null,
    workspaceStatus: workspace?.workspaceStatus ?? null,
    roleId: workspace?.roleId ?? null,
    permissionsFingerprint: workspace
      ? computePermissionsFingerprint(workspace.effectivePermissions)
      : '0:811c9dc5'
  }
}

export async function getActorAppPulse(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<AppPulseDto> {
  const auth = buildPulseAuth(actor)
  const workspace = actor.workspace
  if (actor.role === 'super_admin') {
    return {
      ts: Date.now(),
      auth,
      notifications: null,
      kitchen: null,
      adminAlerts: await getAdminAlertPulse(actor, bindings)
    }
  }
  if (!workspace || workspace.workspaceStatus !== 'active') {
    return {
      ts: Date.now(),
      auth,
      notifications: null,
      kitchen: null
    }
  }

  const canKitchen = hasPermission(workspace.effectivePermissions, 'pos:kitchen')
  const [notifications, kitchen] = await Promise.all([
    getActorNotificationPulse(actor, bindings),
    canKitchen ? getWorkspaceKitchenPulse(actor, bindings) : Promise.resolve(null)
  ])

  return {
    ts: Date.now(),
    auth,
    notifications,
    kitchen
  }
}
