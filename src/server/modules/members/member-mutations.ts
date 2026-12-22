import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { account, auditLogs, session, trash, user, workspaceMembers } from '@/server/db/schema'

export async function provisionMemberBatch(
  db: AppDatabase,
  params: {
    memberId: string
    userId: string
    workspaceId: string
    roleId: string
    name: string
    email: string
    passwordHash: string
    employeeCode: string | null
    jobTitle: string | null
    extraPermissionsJson: string | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(user).values({
      id: params.userId,
      name: params.name,
      email: params.email,
      emailVerified: false,
      role: 'user',
      mustChangePassword: true,
      provisionedBy: params.actorId,
      banned: false,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: params.userId,
      providerId: 'credential',
      userId: params.userId,
      password: params.passwordHash,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(workspaceMembers).values({
      id: params.memberId,
      workspaceId: params.workspaceId,
      userId: params.userId,
      roleId: params.roleId,
      employeeCode: params.employeeCode,
      jobTitle: params.jobTitle,
      extraPermissionsJson: params.extraPermissionsJson,
      isActive: true,
      addedBy: params.actorId,
      joinedAt: params.now,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'member_provisioned',
      entityType: 'workspace_member',
      entityId: params.memberId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updateMemberBatch(
  db: AppDatabase,
  params: {
    memberId: string
    userId: string
    workspaceId: string
    actorId: string
    actorRole: string
    clearWorkspaceSessions: boolean
    updates: {
      roleId?: string
      employeeCode?: string | null
      jobTitle?: string | null
      extraPermissionsJson?: string | null
      isActive?: boolean
    }
    requestId?: string
    now: Date
  }
): Promise<void> {
  const updateMemberStmt = db
    .update(workspaceMembers)
    .set({ ...params.updates, updatedAt: params.now })
    .where(
      and(
        eq(workspaceMembers.id, params.memberId),
        eq(workspaceMembers.workspaceId, params.workspaceId),
        isNull(workspaceMembers.deletedAt)
      )
    )
  const auditStmt = db.insert(auditLogs).values({
    workspaceId: params.workspaceId,
    requestId: params.requestId ?? null,
    eventCategory: 'governance',
    action: 'member_updated',
    entityType: 'workspace_member',
    entityId: params.memberId,
    actorId: params.actorId,
    actorRole: params.actorRole,
    executionStatus: 'success',
    occurredAt: params.now
  })
  if (params.clearWorkspaceSessions) {
    await db.batch([
      updateMemberStmt,
      auditStmt,
      db
        .update(session)
        .set({ activeWorkspaceId: null, updatedAt: params.now })
        .where(
          and(eq(session.userId, params.userId), eq(session.activeWorkspaceId, params.workspaceId))
        )
    ])
    return
  }
  await db.batch([updateMemberStmt, auditStmt])
}

export async function resetMemberPasswordBatch(
  db: AppDatabase,
  params: {
    memberId: string
    userId: string
    workspaceId: string
    passwordHash: string
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(account)
      .set({ password: params.passwordHash, updatedAt: params.now })
      .where(and(eq(account.userId, params.userId), eq(account.providerId, 'credential'))),
    db
      .update(user)
      .set({ mustChangePassword: true, updatedAt: params.now })
      .where(eq(user.id, params.userId)),
    db
      .update(session)
      .set({ expiresAt: new Date(0), activeWorkspaceId: null, updatedAt: params.now })
      .where(eq(session.userId, params.userId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'auth',
      action: 'member_password_reset',
      entityType: 'workspace_member',
      entityId: params.memberId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeleteMemberBatch(
  db: AppDatabase,
  params: {
    memberId: string
    userId: string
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
      .update(workspaceMembers)
      .set({
        isActive: false,
        deletedAt: params.now,
        deletedBy: params.actorId,
        updatedAt: params.now
      })
      .where(
        and(
          eq(workspaceMembers.id, params.memberId),
          eq(workspaceMembers.workspaceId, params.workspaceId),
          isNull(workspaceMembers.deletedAt)
        )
      ),
    db
      .update(session)
      .set({ activeWorkspaceId: null, updatedAt: params.now })
      .where(
        and(eq(session.userId, params.userId), eq(session.activeWorkspaceId, params.workspaceId))
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'workspace_member',
      entityId: params.memberId,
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
      action: 'member_soft_deleted',
      entityType: 'workspace_member',
      entityId: params.memberId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
