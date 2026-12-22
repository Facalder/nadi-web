import 'server-only'
import { and, desc, eq, isNull, lt, lte, or } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, trash } from '@/server/db/schema'

const TRASH_SELECT_FIELDS = {
  id: trash.id,
  workspaceId: trash.workspaceId,
  entityType: trash.entityType,
  entityId: trash.entityId,
  displayName: trash.displayName,
  snapshotJson: trash.snapshotJson,
  deletedBy: trash.deletedBy,
  deletedAt: trash.deletedAt,
  purgeAfter: trash.purgeAfter
}

export async function listTrashCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    entityType?: string
    cursorDeletedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [eq(trash.workspaceId, params.workspaceId), isNull(trash.restoredAt)]
  if (params.entityType) {
    conditions.push(eq(trash.entityType, params.entityType))
  }
  if (params.cursorDeletedAt && params.cursorId) {
    const cursorFilter = or(
      lt(trash.deletedAt, params.cursorDeletedAt),
      and(eq(trash.deletedAt, params.cursorDeletedAt), lt(trash.id, params.cursorId))
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }

  return db
    .select(TRASH_SELECT_FIELDS)
    .from(trash)
    .where(and(...conditions))
    .orderBy(desc(trash.deletedAt), desc(trash.id))
    .limit(params.limit + 1)
}

export async function findTrashItemById(db: AppDatabase, workspaceId: string, trashId: string) {
  const rows = await db
    .select(TRASH_SELECT_FIELDS)
    .from(trash)
    .where(and(eq(trash.id, trashId), eq(trash.workspaceId, workspaceId), isNull(trash.restoredAt)))
    .limit(1)
  return rows[0] ?? null
}

export async function findExpiredTrashItems(
  db: AppDatabase,
  params: { workspaceId?: string; now: Date; limit: number }
) {
  const conditions = [isNull(trash.restoredAt), lte(trash.purgeAfter, params.now)]
  if (params.workspaceId) {
    conditions.push(eq(trash.workspaceId, params.workspaceId))
  }
  return db
    .select(TRASH_SELECT_FIELDS)
    .from(trash)
    .where(and(...conditions))
    .limit(params.limit)
}

export async function executeTrashRestoreBatch(
  db: AppDatabase,
  params: {
    trashId: string
    workspaceId: string
    entityType: string
    entityId: string
    restoreStmt: BatchItem<'sqlite'>
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    params.restoreStmt,
    db
      .update(trash)
      .set({ restoredAt: params.now, restoredBy: params.actorId })
      .where(
        and(
          eq(trash.id, params.trashId),
          eq(trash.workspaceId, params.workspaceId),
          isNull(trash.restoredAt)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: `${params.entityType}_restored`,
      entityType: params.entityType,
      entityId: params.entityId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function executeTrashPurgeBatch(
  db: AppDatabase,
  params: {
    trashId: string
    workspaceId: string
    entityType: string
    entityId: string
    deleteStmt: BatchItem<'sqlite'>
    actorId: string | null
    actorRole: string | null
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    params.deleteStmt,
    db
      .delete(trash)
      .where(and(eq(trash.id, params.trashId), eq(trash.workspaceId, params.workspaceId))),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: `${params.entityType}_purged`,
      entityType: params.entityType,
      entityId: params.entityId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export function buildExpiredTrashPurgeStatements(
  db: AppDatabase,
  params: {
    trashId: string
    workspaceId: string
    entityType: string
    entityId: string
    deleteEntityStmt: BatchItem<'sqlite'>
    actorId: string | null
    actorRole: string
    requestId?: string
    now: Date
  }
): BatchItem<'sqlite'>[] {
  return [
    params.deleteEntityStmt,
    db
      .delete(trash)
      .where(and(eq(trash.id, params.trashId), eq(trash.workspaceId, params.workspaceId))),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: `${params.entityType}_expired_purged`,
      entityType: params.entityType,
      entityId: params.entityId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]
}

export async function runPurgeStatementsBatch(
  db: AppDatabase,
  statements: BatchItem<'sqlite'>[]
): Promise<void> {
  if (statements.length === 0) {
    return
  }
  const [first, ...rest] = statements
  await db.batch([first, ...rest])
}
