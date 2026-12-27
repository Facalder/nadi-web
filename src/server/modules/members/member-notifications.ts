import 'server-only'
import { bumpRbacCache } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { dispatchNotificationSafe } from '@/server/modules/notifications/notifications.service'

export async function notifyMemberAccessUpdated(
  workspace: { workspaceId: string; workspaceName: string },
  memberId: string,
  recipientUserId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<void> {
  await Promise.all([
    bumpRbacCache(workspace.workspaceId, bindings),
    dispatchNotificationSafe(
      {
        eventKey: 'member.access_updated',
        workspaceId: workspace.workspaceId,
        memberId,
        recipientUserId,
        summary: `Peran atau status aksesmu di ${workspace.workspaceName} telah diperbarui.`,
        requestId
      },
      bindings
    )
  ])
}

export async function notifyMemberPasswordReset(
  workspaceId: string,
  memberId: string,
  recipientUserId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<void> {
  await Promise.all([
    bumpRbacCache(workspaceId, bindings),
    dispatchNotificationSafe(
      { eventKey: 'member.password_reset', workspaceId, memberId, recipientUserId, requestId },
      bindings
    )
  ])
}

export async function notifyMemberRemoved(
  workspaceId: string,
  memberId: string,
  memberName: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<void> {
  await Promise.all([
    bumpRbacCache(workspaceId, bindings),
    dispatchNotificationSafe(
      { eventKey: 'member.removed', workspaceId, memberId, memberName, requestId },
      bindings
    )
  ])
}
