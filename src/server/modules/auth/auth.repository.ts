import 'server-only'
import { and, asc, eq, isNull, ne } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  account,
  auditLogs,
  session,
  user,
  workspaceMembers,
  workspaceRoles,
  workspaces
} from '@/server/db/schema'

export async function findUserWorkspaces(db: AppDatabase, userId: string) {
  return db
    .select({
      workspaceId: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      businessType: workspaces.businessType,
      status: workspaces.status,
      roleId: workspaceRoles.id,
      roleSlug: workspaceRoles.slug,
      roleName: workspaceRoles.name,
      systemKey: workspaceRoles.systemKey,
      isActive: workspaceMembers.isActive
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .innerJoin(workspaceRoles, eq(workspaceMembers.roleId, workspaceRoles.id))
    .where(
      and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.isActive, true),
        isNull(workspaceMembers.deletedAt),
        isNull(workspaces.deletedAt),
        isNull(workspaceRoles.deletedAt)
      )
    )
    .orderBy(asc(workspaceMembers.joinedAt))
}

export async function findActiveMembershipWithRole(
  db: AppDatabase,
  userId: string,
  workspaceId: string
) {
  const rows = await db
    .select({
      workspaceId: workspaces.id,
      workspaceName: workspaces.name,
      workspaceSlug: workspaces.slug,
      workspaceStatus: workspaces.status,
      memberId: workspaceMembers.id,
      memberIsActive: workspaceMembers.isActive,
      roleId: workspaceRoles.id,
      roleSlug: workspaceRoles.slug,
      roleName: workspaceRoles.name,
      systemKey: workspaceRoles.systemKey,
      permissionsJson: workspaceRoles.permissionsJson,
      extraPermissionsJson: workspaceMembers.extraPermissionsJson,
      maxPoAmountIdr: workspaceRoles.maxPoAmountIdr,
      maxDiscountPercent: workspaceRoles.maxDiscountPercent
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .innerJoin(workspaceRoles, eq(workspaceMembers.roleId, workspaceRoles.id))
    .where(
      and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.workspaceId, workspaceId),
        isNull(workspaceMembers.deletedAt),
        isNull(workspaces.deletedAt),
        isNull(workspaceRoles.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findCredentialAccountByUserId(db: AppDatabase, userId: string) {
  const rows = await db
    .select({
      id: account.id,
      password: account.password
    })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
    .limit(1)
  return rows[0] ?? null
}

export async function switchSessionWorkspaceBatch(
  db: AppDatabase,
  params: {
    sessionId: string
    userId: string
    workspaceId: string
    actorRole: string
    requestId?: string
  }
): Promise<void> {
  const now = new Date()
  await db.batch([
    db
      .update(session)
      .set({
        activeWorkspaceId: params.workspaceId,
        updatedAt: now
      })
      .where(and(eq(session.id, params.sessionId), eq(session.userId, params.userId))),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'auth',
      action: 'active_workspace_switched',
      entityType: 'session',
      entityId: params.sessionId,
      actorId: params.userId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: now
    })
  ])
}

export async function completeFirstPasswordBatch(
  db: AppDatabase,
  params: {
    accountId: string
    userId: string
    sessionId: string
    activeWorkspaceId: string | null
    actorRole: string
    newPasswordHash: string
    requestId?: string
  }
): Promise<void> {
  const now = new Date()
  await db.batch([
    db
      .update(account)
      .set({ password: params.newPasswordHash, updatedAt: now })
      .where(eq(account.id, params.accountId)),
    db
      .update(user)
      .set({ mustChangePassword: false, updatedAt: now })
      .where(eq(user.id, params.userId)),
    db
      .delete(session)
      .where(and(eq(session.userId, params.userId), ne(session.id, params.sessionId))),
    db.insert(auditLogs).values({
      workspaceId: params.activeWorkspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'auth',
      action: 'first_password_changed',
      entityType: 'user',
      entityId: params.userId,
      actorId: params.userId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: now
    })
  ])
}
