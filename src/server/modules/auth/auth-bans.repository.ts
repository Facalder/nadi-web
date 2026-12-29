import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, session, user } from '@/server/db/schema'

export async function findAccountForAccess(db: AppDatabase, userId: string) {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      banExpires: user.banExpires
    })
    .from(user)
    .where(and(eq(user.id, userId), isNull(user.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

export async function updateAccountAccessBatch(
  db: AppDatabase,
  params: {
    userId: string
    blocked: boolean
    reason: string
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const accountUpdate = db
    .update(user)
    .set({
      banned: params.blocked,
      banReason: params.blocked ? params.reason : null,
      banExpires: null,
      updatedAt: params.now
    })
    .where(eq(user.id, params.userId))
  const audit = db.insert(auditLogs).values({
    workspaceId: null,
    requestId: params.requestId ?? null,
    eventCategory: 'platform',
    action: params.blocked ? 'platform.user_blocked' : 'platform.user_unblocked',
    entityType: 'user',
    entityId: params.userId,
    actorId: params.actorId,
    actorRole: params.actorRole,
    humanDiffJson: JSON.stringify({ reason: params.reason }),
    executionStatus: 'success',
    occurredAt: params.now
  })
  if (!params.blocked) {
    await db.batch([accountUpdate, audit])
    return
  }
  await db.batch([
    accountUpdate,
    db.delete(session).where(eq(session.userId, params.userId)),
    audit
  ])
}
