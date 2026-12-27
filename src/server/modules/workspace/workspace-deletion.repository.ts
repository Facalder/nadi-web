import 'server-only'
import { and, desc, eq, gt, isNotNull, isNull, lte, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, posShifts, session, trash, verification, workspaces } from '@/server/db/schema'

const DELETED_FIELDS = {
  id: workspaces.id,
  name: workspaces.name,
  slug: workspaces.slug,
  businessType: workspaces.businessType,
  businessTypeLabel: workspaces.businessTypeLabel,
  deletedAt: workspaces.deletedAt
}

export async function saveDeletionCode(
  db: AppDatabase,
  params: { key: string; codeHash: string; expiresAt: Date; resendBefore: Date; now: Date }
): Promise<boolean> {
  const values = {
    value: JSON.stringify({ hash: params.codeHash, attempts: 0 }),
    expiresAt: params.expiresAt,
    createdAt: params.now,
    updatedAt: params.now
  }
  const rows = await db
    .insert(verification)
    .values({ id: params.key, identifier: params.key, ...values })
    .onConflictDoUpdate({
      target: verification.id,
      set: values,
      setWhere: lte(verification.createdAt, params.resendBefore)
    })
    .returning({ id: verification.id })
  return rows.length > 0
}

export async function claimDeletionAttempt(
  db: AppDatabase,
  params: { key: string; maxAttempts: number; now: Date }
): Promise<string | null> {
  const attempts = sql`json_extract(${verification.value}, '$.attempts')`
  const rows = await db
    .update(verification)
    .set({
      value: sql`json_set(${verification.value}, '$.attempts', ${attempts} + 1)`,
      updatedAt: params.now
    })
    .where(
      and(
        eq(verification.id, params.key),
        gt(verification.expiresAt, params.now),
        sql`${attempts} < ${params.maxAttempts}`
      )
    )
    .returning({ value: verification.value })
  return rows[0]?.value ?? null
}

export async function removeDeletionCode(db: AppDatabase, key: string): Promise<boolean> {
  const rows = await db
    .delete(verification)
    .where(eq(verification.id, key))
    .returning({ id: verification.id })
  return rows.length > 0
}

export async function hasOpenShiftInWorkspace(
  db: AppDatabase,
  workspaceId: string
): Promise<boolean> {
  const rows = await db
    .select({ id: posShifts.id })
    .from(posShifts)
    .where(
      and(
        eq(posShifts.workspaceId, workspaceId),
        eq(posShifts.status, 'open'),
        isNull(posShifts.deletedAt)
      )
    )
    .limit(1)
  return rows.length > 0
}

export async function listDeletedOwnedWorkspaces(
  db: AppDatabase,
  params: { ownerId: string; deletedAfter: Date; workspaceId?: string }
) {
  return db
    .select(DELETED_FIELDS)
    .from(workspaces)
    .where(
      and(
        eq(workspaces.ownerId, params.ownerId),
        isNotNull(workspaces.deletedAt),
        gt(workspaces.deletedAt, params.deletedAfter),
        params.workspaceId ? eq(workspaces.id, params.workspaceId) : undefined
      )
    )
    .orderBy(desc(workspaces.deletedAt))
}

export async function softDeleteWorkspaceBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    actorRole: string
    displayName: string
    snapshotJson: string
    purgeAfter: Date
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(workspaces)
      .set({
        deletedAt: params.now,
        deletedBy: params.actorId,
        updatedAt: params.now
      })
      .where(and(eq(workspaces.id, params.workspaceId), isNull(workspaces.deletedAt))),
    db
      .update(session)
      .set({
        activeWorkspaceId: null,
        updatedAt: params.now
      })
      .where(eq(session.activeWorkspaceId, params.workspaceId)),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'workspace',
      entityId: params.workspaceId,
      displayName: params.displayName,
      snapshotJson: params.snapshotJson,
      deletedBy: params.actorId,
      deletedAt: params.now,
      purgeAfter: params.purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'workspace_soft_deleted',
      entityType: 'workspace',
      entityId: params.workspaceId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function restoreWorkspaceBatch(
  db: AppDatabase,
  params: { workspaceId: string; actorId: string; slug: string; requestId?: string; now: Date }
): Promise<void> {
  await db.batch([
    db
      .update(workspaces)
      .set({ deletedAt: null, deletedBy: null, slug: params.slug, updatedAt: params.now })
      .where(and(eq(workspaces.id, params.workspaceId), isNotNull(workspaces.deletedAt))),
    db
      .update(trash)
      .set({ restoredAt: params.now, restoredBy: params.actorId })
      .where(
        and(
          eq(trash.entityType, 'workspace'),
          eq(trash.entityId, params.workspaceId),
          isNull(trash.restoredAt)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'workspace_restored',
      entityType: 'workspace',
      entityId: params.workspaceId,
      actorId: params.actorId,
      actorRole: 'owner',
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
