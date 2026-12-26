import 'server-only'
import {
  and,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  sql,
  type SQL
} from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { notificationReads, notifications } from '@/server/db/schema'
import type { NotificationCategory, NotificationSeverity } from '@/shared/enums'
import type {
  NotificationEmailStatus,
  NotificationEventKey,
  NotificationSourceModule
} from '@/shared/media-notification-schemas'
import type { Permission } from '@/shared/permissions'

export type NotificationRow = typeof notifications.$inferSelect

export type NotificationFeedRow = NotificationRow & {
  readAt: Date | null
  requiresAction: boolean
}

const UNREAD_WINDOW_MS = 30 * 86_400_000

const awaitingDecision = sql<number>`(${notifications.eventKey} = 'hitl.proposals_pending' AND ${notifications.entityId} IS NOT NULL AND EXISTS (SELECT 1 FROM ai_action_proposals p WHERE p.workspace_id = ${notifications.workspaceId} AND p.run_id = ${notifications.entityId} AND p.status = 'pending_approval' AND p.deleted_at IS NULL))`

export async function insertNotificationRow(
  db: AppDatabase,
  input: {
    id: string
    workspaceId: string
    recipientUserId: string | null
    permissionScope: string | null
    category: NotificationCategory
    severity: NotificationSeverity
    eventKey: NotificationEventKey
    sourceModule: NotificationSourceModule
    dedupKey: string | null
    requestId: string | null
    emailStatus: NotificationEmailStatus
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
    eventKey: input.eventKey,
    sourceModule: input.sourceModule,
    dedupKey: input.dedupKey,
    requestId: input.requestId,
    emailStatus: input.emailStatus,
    title: input.title,
    body: input.body,
    actionUrl: input.actionUrl,
    entityType: input.entityType,
    entityId: input.entityId,
    createdAt: input.now
  })
}

export async function updateNotificationEmailStatus(
  db: AppDatabase,
  id: string,
  emailStatus: NotificationEmailStatus
): Promise<void> {
  await db.update(notifications).set({ emailStatus }).where(eq(notifications.id, id))
}

export async function hasRecentDedupNotification(
  db: AppDatabase,
  workspaceId: string,
  dedupKey: string,
  since: Date
): Promise<boolean> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.workspaceId, workspaceId),
        eq(notifications.dedupKey, dedupKey),
        gte(notifications.createdAt, since)
      )
    )
    .limit(1)
  return rows.length > 0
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

function withinUnreadWindow() {
  return gte(notifications.createdAt, new Date(Date.now() - UNREAD_WINDOW_MS))
}

function readByUser(userId: string) {
  return and(
    eq(notificationReads.notificationId, notifications.id),
    eq(notificationReads.userId, userId)
  )
}

function selectWithReadState(db: AppDatabase, userId: string) {
  return db
    .select({
      ...getTableColumns(notifications),
      readAt: notificationReads.readAt,
      requiresAction: awaitingDecision.mapWith(Boolean)
    })
    .from(notifications)
    .leftJoin(notificationReads, readByUser(userId))
}

export async function listNotificationsCursor(
  db: AppDatabase,
  audience: NotificationAudience,
  input: {
    unreadOnly?: boolean
    category?: NotificationCategory
    severity?: NotificationSeverity
    sourceModule?: NotificationSourceModule
    eventKey?: NotificationEventKey
    likePattern?: string | null
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
): Promise<NotificationFeedRow[]> {
  const conditions: Array<SQL | undefined> = audienceConditions(audience)
  if (input.unreadOnly) conditions.push(isNull(notificationReads.readAt), withinUnreadWindow())
  if (input.category) conditions.push(eq(notifications.category, input.category))
  if (input.severity) conditions.push(eq(notifications.severity, input.severity))
  if (input.sourceModule) conditions.push(eq(notifications.sourceModule, input.sourceModule))
  if (input.eventKey) conditions.push(eq(notifications.eventKey, input.eventKey))
  if (input.likePattern) {
    conditions.push(
      or(
        sql`${notifications.title} LIKE ${input.likePattern} ESCAPE '\\'`,
        sql`${notifications.body} LIKE ${input.likePattern} ESCAPE '\\'`
      )
    )
  }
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
    .where(
      and(...audienceConditions(audience), isNull(notificationReads.readAt), withinUnreadWindow())
    )
  return Number(rows[0]?.total ?? 0)
}

export async function findLatestNotificationId(
  db: AppDatabase,
  audience: NotificationAudience
): Promise<string | null> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(...audienceConditions(audience)))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(1)
  return rows[0]?.id ?? null
}

export async function findVisibleNotificationById(
  db: AppDatabase,
  audience: NotificationAudience,
  id: string
): Promise<NotificationFeedRow | null> {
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
        .leftJoin(notificationReads, readByUser(audience.userId))
        .where(
          and(
            ...audienceConditions(audience),
            isNull(notificationReads.readAt),
            sql`NOT ${awaitingDecision}`
          )
        )
    )
    .onConflictDoNothing()
}
