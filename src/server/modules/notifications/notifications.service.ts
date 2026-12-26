import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  buildLikePattern,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'
import {
  isSafeInternalActionUrl,
  type NotificationEmailStatus,
  type NotificationEventKey,
  type NotificationSourceModule
} from '@/shared/media-notification-schemas'
import { hasPermission } from '@/shared/permissions'
import { parseMutedCategoriesJson } from './notification-catalog'
import { dispatchNotificationCore } from './notification-dispatcher'
import { findMutedCategoriesJson, upsertMutedCategories } from './notification-prefs-queries'
import {
  acknowledgeAllWorkspaceInsights,
  acknowledgeInsightsByRunId
} from './notification-read-sync'
import {
  countUnreadNotifications,
  findLatestNotificationId,
  findVisibleNotificationById,
  insertAllVisibleNotificationReads,
  insertNotificationRead,
  insertNotificationRow,
  listNotificationsCursor,
  type NotificationAudience,
  type NotificationFeedRow
} from './notifications.repository'
import type {
  EmitNotificationInput,
  ListNotificationsQuery,
  NotificationDto,
  NotificationEvent,
  NotificationListResultDto,
  NotificationPreferencesDto,
  NotificationPulseDto
} from './notifications.types'

async function resolveAudience(db: AppDatabase, actor: AuthActor): Promise<NotificationAudience> {
  const workspace = requireActiveWorkspace(actor)
  const raw = await findMutedCategoriesJson(db, workspace.workspaceId, actor.userId)
  return {
    workspaceId: workspace.workspaceId,
    userId: actor.userId,
    permissions: workspace.effectivePermissions,
    mutedCategories: parseMutedCategoriesJson(raw)
  }
}

function toNotificationDto(row: NotificationFeedRow): NotificationDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    category: row.category as NotificationCategory,
    severity: row.severity as NotificationSeverity,
    eventKey: row.eventKey as NotificationEventKey,
    sourceModule: row.sourceModule as NotificationSourceModule,
    emailStatus: row.emailStatus as NotificationEmailStatus,
    title: row.title,
    body: row.body,
    actionUrl: isSafeInternalActionUrl(row.actionUrl) ? row.actionUrl : null,
    entityType: row.entityType,
    entityId: row.entityId,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    requiresAction: !row.readAt && row.requiresAction,
    createdAt: row.createdAt.toISOString()
  }
}

export async function emitWorkspaceNotification(
  input: EmitNotificationInput,
  bindings: RuntimeBindings
): Promise<NotificationDto> {
  const db = requireDb(bindings)
  const id = crypto.randomUUID()
  const now = new Date()
  const severity = input.severity ?? 'info'
  const eventKey = input.eventKey ?? 'legacy'
  const sourceModule = input.sourceModule ?? 'system'
  const emailStatus = input.emailStatus ?? 'none'
  const safeActionUrl = isSafeInternalActionUrl(input.actionUrl) ? input.actionUrl : null

  await insertNotificationRow(db, {
    id,
    workspaceId: input.workspaceId,
    recipientUserId: input.recipientUserId ?? null,
    permissionScope: input.permissionScope ?? null,
    category: input.category,
    severity,
    eventKey,
    sourceModule,
    dedupKey: input.dedupKey ?? null,
    requestId: input.requestId ?? null,
    emailStatus,
    title: input.title.slice(0, 140),
    body: input.body.slice(0, 320),
    actionUrl: safeActionUrl,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    now
  })

  return {
    id,
    workspaceId: input.workspaceId,
    category: input.category,
    severity,
    eventKey,
    sourceModule,
    emailStatus,
    title: input.title.slice(0, 140),
    body: input.body.slice(0, 320),
    actionUrl: safeActionUrl,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    readAt: null,
    requiresAction: false,
    createdAt: now.toISOString()
  }
}

export async function emitWorkspaceNotificationSafe(
  input: EmitNotificationInput,
  bindings: RuntimeBindings
): Promise<void> {
  try {
    await emitWorkspaceNotification(input, bindings)
  } catch (error) {
    getLogger().warn(
      { err: error, workspaceId: input.workspaceId, category: input.category },
      'Gagal mencatat notifikasi workspace'
    )
  }
}

export async function dispatchNotification(
  event: NotificationEvent,
  bindings: RuntimeBindings
): Promise<NotificationDto | null> {
  return dispatchNotificationCore(event, bindings, emitWorkspaceNotification)
}

export async function dispatchNotificationSafe(
  event: NotificationEvent,
  bindings: RuntimeBindings
): Promise<void> {
  try {
    await dispatchNotification(event, bindings)
  } catch (error) {
    getLogger().warn(
      { err: error, workspaceId: event.workspaceId, eventKey: event.eventKey },
      'Gagal memproses notifikasi terpusat'
    )
  }
}

export async function listActorNotifications(
  actor: AuthActor,
  query: ListNotificationsQuery,
  bindings: RuntimeBindings
): Promise<NotificationListResultDto> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  const limit = resolvePageLimit(query.limit ?? 20, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null

  const [rows, unreadCount] = await Promise.all([
    listNotificationsCursor(db, audience, {
      unreadOnly: query.unreadOnly,
      category: query.category,
      severity: query.severity,
      sourceModule: query.sourceModule,
      eventKey: query.eventKey,
      likePattern: buildLikePattern(query.q),
      cursorCreatedAt: cursor?.timestamp,
      cursorId: cursor?.id,
      limit: limit + 1
    }),
    countUnreadNotifications(db, audience)
  ])

  const page = buildCursorPage(rows, limit, (row) => ({
    timestamp: row.createdAt,
    id: row.id
  }))

  return { ...page, items: page.items.map(toNotificationDto), unreadCount }
}

export async function markActorNotificationRead(
  actor: AuthActor,
  id: string,
  bindings: RuntimeBindings
): Promise<{ read: boolean; id: string; requiresManualApproval?: boolean }> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  const row = await findVisibleNotificationById(db, audience, id)
  if (!row) throw new NotFoundError('Notifikasi tidak ditemukan')
  if (row.requiresAction) {
    return { read: false, id, requiresManualApproval: true }
  }
  const now = new Date()
  await insertNotificationRead(db, id, actor.userId, now)
  if (row.eventKey === 'hitl.insight_recorded' && row.entityId) {
    await acknowledgeInsightsByRunId(db, {
      workspaceId: audience.workspaceId,
      actorId: actor.userId,
      runId: row.entityId,
      now
    })
    await bumpModuleCache('hitl', bindings)
  }
  return { read: true, id }
}

export async function markAllActorNotificationsRead(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<{ readAll: true }> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  const now = new Date()
  await insertAllVisibleNotificationReads(db, audience, now)
  if (
    hasPermission(audience.permissions, 'ai:read') &&
    !audience.mutedCategories.includes('ai_approval')
  ) {
    await acknowledgeAllWorkspaceInsights(db, {
      workspaceId: audience.workspaceId,
      actorId: actor.userId,
      now
    })
    await bumpModuleCache('hitl', bindings)
  }
  return { readAll: true }
}

export { markEntityNotificationsReadSafe } from './notification-read-sync'

export async function getActorNotificationPreferences(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<NotificationPreferencesDto> {
  const audience = await resolveAudience(requireDb(bindings), actor)
  return { mutedCategories: [...audience.mutedCategories] }
}

export async function updateActorNotificationPreferences(
  actor: AuthActor,
  input: NotificationPreferencesDto,
  bindings: RuntimeBindings
): Promise<NotificationPreferencesDto> {
  const workspace = requireActiveWorkspace(actor)
  const mutedCategories = Array.from(new Set(input.mutedCategories))
  await upsertMutedCategories(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    userId: actor.userId,
    mutedCategoriesJson: JSON.stringify(mutedCategories),
    now: new Date()
  })
  return { mutedCategories }
}

export async function getActorNotificationPulse(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<NotificationPulseDto> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  const [unreadCount, latestId] = await Promise.all([
    countUnreadNotifications(db, audience),
    findLatestNotificationId(db, audience)
  ])
  return { unreadCount, latestId }
}
