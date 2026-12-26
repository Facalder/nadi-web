import 'server-only'
import { bumpModuleCache } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { dispatchNotificationSafe } from '@/server/modules/notifications/notifications.service'

export async function finalizeKillSwitchActivated(
  params: {
    workspaceId: string
    actorName: string
    reason: string
    haltedProposalsCount: number
    requestId?: string
  },
  bindings: RuntimeBindings
): Promise<void> {
  await Promise.all([
    bumpModuleCache('governance', bindings),
    bumpModuleCache('hitl', bindings),
    dispatchNotificationSafe({ eventKey: 'governance.kill_switch_activated', ...params }, bindings)
  ])
}

export async function finalizeKillSwitchResumed(
  params: { workspaceId: string; actorName: string; requestId?: string },
  bindings: RuntimeBindings
): Promise<void> {
  await Promise.all([
    bumpModuleCache('governance', bindings),
    bumpModuleCache('hitl', bindings),
    dispatchNotificationSafe({ eventKey: 'governance.kill_switch_resumed', ...params }, bindings)
  ])
}
