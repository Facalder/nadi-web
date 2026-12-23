import 'server-only'
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  session,
  trash,
  workspaceAiPolicies,
  workspaceMembers,
  workspaceRoles,
  workspaces
} from '@/server/db/schema'
import type { BusinessType, WorkspaceRole } from '@/shared/enums'

export async function findWorkspacesByUserId(db: AppDatabase, userId: string) {
  return db
    .select({
      workspaceId: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      businessType: workspaces.businessType,
      status: workspaces.status,
      timezone: workspaces.timezone,
      currency: workspaces.currency,
      ownerId: workspaces.ownerId,
      roleId: workspaceRoles.id,
      roleSlug: workspaceRoles.slug,
      roleName: workspaceRoles.name,
      systemKey: workspaceRoles.systemKey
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

export async function findWorkspaceById(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({
      id: workspaces.id,
      ownerId: workspaces.ownerId,
      name: workspaces.name,
      slug: workspaces.slug,
      businessType: workspaces.businessType,
      status: workspaces.status,
      timezone: workspaces.timezone,
      currency: workspaces.currency,
      createdAt: workspaces.createdAt
    })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

export async function findWorkspaceBySlug(db: AppDatabase, slug: string) {
  const rows = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(and(eq(workspaces.slug, slug), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

export async function countOwnedWorkspaces(db: AppDatabase, ownerId: string): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(workspaces)
    .where(and(eq(workspaces.ownerId, ownerId), isNull(workspaces.deletedAt)))
  return Number(rows[0]?.total ?? 0)
}

export async function findWorkspaceRolesByWorkspaceId(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: workspaceRoles.id,
      systemKey: workspaceRoles.systemKey,
      slug: workspaceRoles.slug,
      name: workspaceRoles.name,
      isSystem: workspaceRoles.isSystem
    })
    .from(workspaceRoles)
    .where(and(eq(workspaceRoles.workspaceId, workspaceId), isNull(workspaceRoles.deletedAt)))
    .orderBy(asc(workspaceRoles.createdAt))
}

export async function createWorkspaceBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    ownerId: string
    sessionId: string
    name: string
    slug: string
    businessType: BusinessType
    timezone: string
    currency: string
    ownerRoleId: string
    roles: Array<{
      id: string
      systemKey: WorkspaceRole
      slug: string
      name: string
      description: string
      permissionsJson: string
    }>
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(workspaces).values({
      id: params.workspaceId,
      ownerId: params.ownerId,
      name: params.name,
      slug: params.slug,
      businessType: params.businessType,
      status: 'active',
      timezone: params.timezone,
      currency: params.currency,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(workspaceRoles).values(
      params.roles.map((role) => ({
        id: role.id,
        workspaceId: params.workspaceId,
        systemKey: role.systemKey,
        slug: role.slug,
        name: role.name,
        description: role.description,
        isSystem: true,
        permissionsJson: role.permissionsJson,
        createdBy: params.ownerId,
        updatedBy: params.ownerId,
        createdAt: params.now,
        updatedAt: params.now
      }))
    ),
    db.insert(workspaceMembers).values({
      id: crypto.randomUUID(),
      workspaceId: params.workspaceId,
      userId: params.ownerId,
      roleId: params.ownerRoleId,
      isActive: true,
      addedBy: params.ownerId,
      joinedAt: params.now,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(workspaceAiPolicies).values({
      workspaceId: params.workspaceId,
      updatedBy: params.ownerId,
      updatedAt: params.now
    }),
    db
      .update(session)
      .set({
        activeWorkspaceId: params.workspaceId,
        updatedAt: params.now
      })
      .where(and(eq(session.id, params.sessionId), eq(session.userId, params.ownerId))),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'workspace_created',
      entityType: 'workspace',
      entityId: params.workspaceId,
      actorId: params.ownerId,
      actorRole: 'owner',
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updateWorkspaceBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    actorRole: string
    name?: string
    businessType?: BusinessType
    timezone?: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const updates: {
    name?: string
    businessType?: BusinessType
    timezone?: string
    updatedAt: Date
  } = { updatedAt: params.now }

  if (params.name !== undefined) {
    updates.name = params.name
  }
  if (params.businessType !== undefined) {
    updates.businessType = params.businessType
  }
  if (params.timezone !== undefined) {
    updates.timezone = params.timezone
  }

  await db.batch([
    db
      .update(workspaces)
      .set(updates)
      .where(and(eq(workspaces.id, params.workspaceId), isNull(workspaces.deletedAt))),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'workspace_updated',
      entityType: 'workspace',
      entityId: params.workspaceId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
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
