import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationSeverity
} from '@/shared/enums'
import {
  countUnreadNotifications,
  findMutedCategoriesJson,
  findVisibleNotificationById,
  insertAllVisibleNotificationReads,
  insertNotificationRead,
  insertNotificationRow,
  listNotificationsCursor,
  upsertMutedCategories,
  type NotificationAudience,
  type NotificationRow
} from './notifications.repository'
import type {
  EmitNotificationInput,
  ListNotificationsQuery,
  NotificationDto,
  NotificationListResultDto,
  NotificationPreferencesDto
} from './notifications.types'

function versionKey(workspaceId: string): string {
  return `notif:ver:${workspaceId}`
}

export async function getNotificationVersion(
  workspaceId: string,
  bindings: RuntimeBindings
): Promise<string> {
  if (!bindings.CACHE_KV) return '0'
  try {
    return (await bindings.CACHE_KV.get(versionKey(workspaceId))) ?? '0'
  } catch {
    return '0'
  }
}

async function bumpNotificationVersion(
  workspaceId: string,
  bindings: RuntimeBindings
): Promise<string> {
  const next = `${Date.now()}`
  if (!bindings.CACHE_KV) return next
  try {
    await bindings.CACHE_KV.put(versionKey(workspaceId), next, { expirationTtl: 86_400 })
  } catch {
    return next
  }
  return next
}

function parseMutedCategories(raw: string | null): NotificationCategory[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? NOTIFICATION_CATEGORIES.filter((category) => parsed.includes(category))
      : []
  } catch (error) {
    getLogger().warn({ err: error }, 'Preferensi notifikasi tersimpan tidak dapat dibaca')
    return []
  }
}

async function resolveAudience(db: AppDatabase, actor: AuthActor): Promise<NotificationAudience> {
  const workspace = requireActiveWorkspace(actor)
  const raw = await findMutedCategoriesJson(db, workspace.workspaceId, actor.userId)
  return {
    workspaceId: workspace.workspaceId,
    userId: actor.userId,
    permissions: workspace.effectivePermissions,
    mutedCategories: parseMutedCategories(raw)
  }
}

function toNotificationDto(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    category: row.category as NotificationCategory,
    severity: row.severity as NotificationSeverity,
    title: row.title,
    body: row.body,
    actionUrl: row.actionUrl,
    entityType: row.entityType,
    entityId: row.entityId,
    readAt: row.readAt ? row.readAt.toISOString() : null,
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

  await insertNotificationRow(db, {
    id,
    workspaceId: input.workspaceId,
    recipientUserId: input.recipientUserId ?? null,
    permissionScope: input.permissionScope ?? null,
    category: input.category,
    severity,
    title: input.title.slice(0, 140),
    body: input.body.slice(0, 320),
    actionUrl: input.actionUrl ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    now
  })

  await bumpNotificationVersion(input.workspaceId, bindings)
  return {
    id,
    workspaceId: input.workspaceId,
    category: input.category,
    severity,
    title: input.title.slice(0, 140),
    body: input.body.slice(0, 320),
    actionUrl: input.actionUrl ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    readAt: null,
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

export async function listActorNotifications(
  actor: AuthActor,
  query: ListNotificationsQuery,
  bindings: RuntimeBindings
): Promise<NotificationListResultDto> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  const limit = resolvePageLimit(query.limit ?? 20, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null

  const [rows, unreadCount, version] = await Promise.all([
    listNotificationsCursor(db, audience, {
      unreadOnly: query.unreadOnly,
      category: query.category,
      cursorCreatedAt: cursor?.timestamp,
      cursorId: cursor?.id,
      limit: limit + 1
    }),
    countUnreadNotifications(db, audience),
    getNotificationVersion(audience.workspaceId, bindings)
  ])

  const page = buildCursorPage(rows, limit, (row) => ({
    timestamp: row.createdAt,
    id: row.id
  }))

  return { ...page, items: page.items.map(toNotificationDto), unreadCount, version }
}

export async function markActorNotificationRead(
  actor: AuthActor,
  id: string,
  bindings: RuntimeBindings
): Promise<{ read: true; id: string }> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  const row = await findVisibleNotificationById(db, audience, id)
  if (!row) {
    throw new NotFoundError('Notifikasi tidak ditemukan')
  }
  await insertNotificationRead(db, id, actor.userId, new Date())
  await bumpNotificationVersion(audience.workspaceId, bindings)
  return { read: true, id }
}

export async function markAllActorNotificationsRead(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<{ readAll: true }> {
  const db = requireDb(bindings)
  const audience = await resolveAudience(db, actor)
  await insertAllVisibleNotificationReads(db, audience, new Date())
  await bumpNotificationVersion(audience.workspaceId, bindings)
  return { readAll: true }
}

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

export async function getActorStreamVersion(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<{ workspaceId: string; version: string }> {
  const workspace = requireActiveWorkspace(actor)
  const version = await getNotificationVersion(workspace.workspaceId, bindings)
  return { workspaceId: workspace.workspaceId, version }
}
