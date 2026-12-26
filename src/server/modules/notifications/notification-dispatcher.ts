import 'server-only'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import { buildNotificationFromEvent, deliverEventEmail } from './notification-catalog'
import {
  hasRecentDedupNotification,
  updateNotificationEmailStatus
} from './notifications.repository'
import type {
  EmitNotificationInput,
  NotificationDto,
  NotificationEvent
} from './notifications.types'

export async function dispatchNotificationCore(
  event: NotificationEvent,
  bindings: RuntimeBindings,
  emitFn: (input: EmitNotificationInput, bindings: RuntimeBindings) => Promise<NotificationDto>
): Promise<NotificationDto | null> {
  const db = requireDb(bindings)
  const payload = buildNotificationFromEvent(event)

  if (payload.dedupKey && payload.dedupWindowMs && payload.dedupWindowMs > 0) {
    const since = new Date(Date.now() - payload.dedupWindowMs)
    if (await hasRecentDedupNotification(db, payload.workspaceId, payload.dedupKey, since)) {
      getLogger().info(
        {
          eventKey: payload.eventKey,
          sourceModule: payload.sourceModule,
          workspaceId: payload.workspaceId,
          deduped: true
        },
        'Notifikasi dilewati karena duplikat dalam jendela waktu'
      )
      return null
    }
  }

  const created = await emitFn(payload, bindings)
  const emailStatus = await deliverEventEmail(db, event, payload.category, bindings)
  if (emailStatus !== 'none') {
    await updateNotificationEmailStatus(db, created.id, emailStatus)
  }

  getLogger().info(
    {
      notificationId: created.id,
      eventKey: created.eventKey,
      sourceModule: created.sourceModule,
      workspaceId: created.workspaceId,
      entityType: created.entityType,
      entityId: created.entityId,
      requestId: payload.requestId ?? null,
      emailStatus
    },
    'Notifikasi diproses'
  )

  return { ...created, emailStatus }
}
