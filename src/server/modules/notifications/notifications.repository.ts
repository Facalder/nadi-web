import 'server-only'
import {
  and,
  count,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  sql,
  type SQL
} from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { notificationPreferences, notificationReads, notifications } from '@/server/db/schema'
import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'
import type { Permission } from '@/shared/permissions'

export type NotificationRow = typeof notifications.$inferSelect

export async function insertNotificationRow(
  db: AppDatabase,
  input: {
    id: string
    workspaceId: string
    recipientUserId: string | null
    permissionScope: string | null
    category: NotificationCategory
    severity: NotificationSeverity
    title: string
    body: string
    actionUrl: string | null
    entityType: string | null
    entityId: string | null
    now: Date
  }
): Promise<void> {
  await db.insert(notifications).values({
    id: input.id,
    workspaceId: input.workspaceId,
    recipientUserId: input.recipientUserId,
    permissionScope: input.permissionScope,
    category: input.category,
    severity: input.severity,
    title: input.title,
    body: input.body,
    actionUrl: input.actionUrl,
    entityType: input.entityType,
    entityId: input.entityId,
    createdAt: input.now
  })
}

export type NotificationAudience = {
  workspaceId: string
  userId: string
  permissions: readonly Permission[]
  mutedCategories: readonly NotificationCategory[]
}

function audienceConditions(audience: NotificationAudience): SQL[] {
  const conditions: Array<SQL | undefined> = [
    eq(notifications.workspaceId, audience.workspaceId),
    or(isNull(notifications.recipientUserId), eq(notifications.recipientUserId, audience.userId)),
    or(
      isNull(notifications.permissionScope),
      inArray(notifications.permissionScope, [...audience.permissions])
    ),
    audience.mutedCategories.length > 0
      ? notInArray(notifications.category, [...audience.mutedCategories])
      : undefined
  ]
  return conditions.filter((condition): condition is SQL => condition !== undefined)
}

function readByUser(userId: string) {
  return and(
    eq(notificationReads.notificationId, notifications.id),
    eq(notificationReads.userId, userId)
  )
}

function selectWithReadState(db: AppDatabase, userId: string) {
  return db
    .select({ ...getTableColumns(notifications), readAt: notificationReads.readAt })
    .from(notifications)
    .leftJoin(notificationReads, readByUser(userId))
}

export async function listNotificationsCursor(
  db: AppDatabase,
  audience: NotificationAudience,
  input: {
    unreadOnly?: boolean
    category?: NotificationCategory
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
): Promise<NotificationRow[]> {
  const conditions: Array<SQL | undefined> = audienceConditions(audience)
  if (input.unreadOnly) conditions.push(isNull(notificationReads.readAt))
  if (input.category) conditions.push(eq(notifications.category, input.category))
  if (input.cursorCreatedAt && input.cursorId) {
    conditions.push(
      or(
        lt(notifications.createdAt, input.cursorCreatedAt),
        and(
          eq(notifications.createdAt, input.cursorCreatedAt),
          lt(notifications.id, input.cursorId)
        )
      )
    )
  }

  return selectWithReadState(db, audience.userId)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(input.limit)
}

export async function countUnreadNotifications(
  db: AppDatabase,
  audience: NotificationAudience
): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(notifications)
    .leftJoin(notificationReads, readByUser(audience.userId))
    .where(and(...audienceConditions(audience), isNull(notificationReads.readAt)))
  return Number(rows[0]?.total ?? 0)
}

export async function findVisibleNotificationById(
  db: AppDatabase,
  audience: NotificationAudience,
  id: string
): Promise<NotificationRow | null> {
  const rows = await selectWithReadState(db, audience.userId)
    .where(and(...audienceConditions(audience), eq(notifications.id, id)))
    .limit(1)
  return rows[0] ?? null
}

export async function insertNotificationRead(
  db: AppDatabase,
  notificationId: string,
  userId: string,
  now: Date
): Promise<void> {
  await db
    .insert(notificationReads)
    .values({ notificationId, userId, readAt: now })
    .onConflictDoNothing()
}

export async function insertAllVisibleNotificationReads(
  db: AppDatabase,
  audience: NotificationAudience,
  now: Date
): Promise<void> {
  await db
    .insert(notificationReads)
    .select(
      db
        .select({
          notificationId: notifications.id,
          userId: sql<string>`${audience.userId}`.as('user_id'),
          readAt: sql<Date>`${now.getTime()}`.as('read_at')
        })
        .from(notifications)
        .where(and(...audienceConditions(audience)))
    )
    .onConflictDoNothing()
}

export async function findMutedCategoriesJson(
  db: AppDatabase,
  workspaceId: string,
  userId: string
): Promise<string | null> {
  const rows = await db
    .select({ mutedCategoriesJson: notificationPreferences.mutedCategoriesJson })
    .from(notificationPreferences)
    .where(
      and(
        eq(notificationPreferences.workspaceId, workspaceId),
        eq(notificationPreferences.userId, userId)
      )
    )
    .limit(1)
  return rows[0]?.mutedCategoriesJson ?? null
}

export async function upsertMutedCategories(
  db: AppDatabase,
  input: { workspaceId: string; userId: string; mutedCategoriesJson: string; now: Date }
): Promise<void> {
  await db
    .insert(notificationPreferences)
    .values({
      workspaceId: input.workspaceId,
      userId: input.userId,
      mutedCategoriesJson: input.mutedCategoriesJson,
      updatedAt: input.now
    })
    .onConflictDoUpdate({
      target: [notificationPreferences.userId, notificationPreferences.workspaceId],
      set: { mutedCategoriesJson: input.mutedCategoriesJson, updatedAt: input.now }
    })
}
