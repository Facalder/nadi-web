import 'server-only'
import { and, count, desc, eq, inArray, isNull, lt, max, ne, or, sql, type SQL } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, session, user, workspaceMembers, workspaces } from '@/server/db/schema'
import type { AuditEventCategory } from '@/shared/enums'
import type { AdminUserFilter } from '@/shared/monitoring-schemas'

type PageCursor = { timestamp: Date; id: string } | null

function activelyBanned(now: Date): SQL {
  return sql`(${user.banned} = 1 and (${user.banExpires} is null or ${user.banExpires} > ${now.getTime()}))`
}

function buildStatusFilter(filter: AdminUserFilter, now: Date): SQL | undefined {
  if (filter === 'blocked') return activelyBanned(now)
  if (filter === 'active') return sql`not ${activelyBanned(now)}`
  if (filter === 'unverified') return eq(user.emailVerified, false)
  return undefined
}

export async function listUsersPage(
  db: AppDatabase,
  params: {
    pattern: string | null
    status: AdminUserFilter
    limit: number
    cursor: PageCursor
    now: Date
  }
) {
  const { pattern, cursor } = params
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      createdAt: user.createdAt
    })
    .from(user)
    .where(
      and(
        isNull(user.deletedAt),
        buildStatusFilter(params.status, params.now),
        pattern
          ? sql`(${user.name} like ${pattern} escape '\\' or ${user.email} like ${pattern} escape '\\')`
          : undefined,
        cursor
          ? or(
              lt(user.createdAt, cursor.timestamp),
              and(eq(user.createdAt, cursor.timestamp), lt(user.id, cursor.id))
            )
          : undefined
      )
    )
    .orderBy(desc(user.createdAt), desc(user.id))
    .limit(params.limit + 1)
}

export async function loadUserStats(db: AppDatabase, userIds: string[]) {
  if (userIds.length === 0) {
    return {
      owned: new Map<string, number>(),
      joined: new Map<string, number>(),
      lastActive: new Map<string, Date>()
    }
  }
  const [ownedRows, joinedRows, sessionRows] = await db.batch([
    db
      .select({ userId: workspaces.ownerId, total: count() })
      .from(workspaces)
      .where(and(inArray(workspaces.ownerId, userIds), isNull(workspaces.deletedAt)))
      .groupBy(workspaces.ownerId),
    db
      .select({ userId: workspaceMembers.userId, total: count() })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(
        and(
          inArray(workspaceMembers.userId, userIds),
          eq(workspaceMembers.isActive, true),
          isNull(workspaceMembers.deletedAt),
          isNull(workspaces.deletedAt),
          ne(workspaces.ownerId, workspaceMembers.userId)
        )
      )
      .groupBy(workspaceMembers.userId),
    db
      .select({ userId: session.userId, lastActiveAt: max(session.lastActiveAt) })
      .from(session)
      .where(inArray(session.userId, userIds))
      .groupBy(session.userId)
  ])
  return {
    owned: new Map(ownedRows.map((row) => [row.userId, row.total])),
    joined: new Map(joinedRows.map((row) => [row.userId, row.total])),
    lastActive: new Map(
      sessionRows.flatMap((row) =>
        row.lastActiveAt ? [[row.userId, row.lastActiveAt] as const] : []
      )
    )
  }
}

export async function listAuditPage(
  db: AppDatabase,
  params: { category?: AuditEventCategory; limit: number; cursor: PageCursor }
) {
  const { cursor } = params
  return db
    .select({
      id: auditLogs.id,
      eventCategory: auditLogs.eventCategory,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      executionStatus: auditLogs.executionStatus,
      actorName: user.name,
      actorRole: auditLogs.actorRole,
      workspaceName: workspaces.name,
      occurredAt: auditLogs.occurredAt
    })
    .from(auditLogs)
    .leftJoin(user, eq(auditLogs.actorId, user.id))
    .leftJoin(workspaces, eq(auditLogs.workspaceId, workspaces.id))
    .where(
      and(
        params.category ? eq(auditLogs.eventCategory, params.category) : undefined,
        cursor
          ? or(
              lt(auditLogs.occurredAt, cursor.timestamp),
              and(eq(auditLogs.occurredAt, cursor.timestamp), lt(auditLogs.id, cursor.id))
            )
          : undefined
      )
    )
    .orderBy(desc(auditLogs.occurredAt), desc(auditLogs.id))
    .limit(params.limit + 1)
}
