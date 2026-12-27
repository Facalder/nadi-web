import 'server-only'
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  trash,
  workspaceAiPolicies,
  workspaceMembers,
  workspaceRoles
} from '@/server/db/schema'

export async function listRolesWithCounts(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: workspaceRoles.id,
      workspaceId: workspaceRoles.workspaceId,
      systemKey: workspaceRoles.systemKey,
      slug: workspaceRoles.slug,
      name: workspaceRoles.name,
      description: workspaceRoles.description,
      isSystem: workspaceRoles.isSystem,
      permissionsJson: workspaceRoles.permissionsJson,
      maxPoAmountIdr: workspaceRoles.maxPoAmountIdr,
      maxDiscountPercent: workspaceRoles.maxDiscountPercent,
      createdAt: workspaceRoles.createdAt,
      updatedAt: workspaceRoles.updatedAt,
      memberCount: count(workspaceMembers.id)
    })
    .from(workspaceRoles)
    .leftJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.roleId, workspaceRoles.id),
        isNull(workspaceMembers.deletedAt),
        eq(workspaceMembers.isActive, true)
      )
    )
    .where(and(eq(workspaceRoles.workspaceId, workspaceId), isNull(workspaceRoles.deletedAt)))
    .groupBy(workspaceRoles.id)
    .orderBy(desc(workspaceRoles.isSystem), asc(workspaceRoles.createdAt))
}

export async function findRoleById(db: AppDatabase, workspaceId: string, roleId: string) {
  const rows = await db
    .select({
      id: workspaceRoles.id,
      workspaceId: workspaceRoles.workspaceId,
      systemKey: workspaceRoles.systemKey,
      slug: workspaceRoles.slug,
      name: workspaceRoles.name,
      description: workspaceRoles.description,
      isSystem: workspaceRoles.isSystem,
      permissionsJson: workspaceRoles.permissionsJson,
      maxPoAmountIdr: workspaceRoles.maxPoAmountIdr,
      maxDiscountPercent: workspaceRoles.maxDiscountPercent,
      createdAt: workspaceRoles.createdAt,
      updatedAt: workspaceRoles.updatedAt
    })
    .from(workspaceRoles)
    .where(
      and(
        eq(workspaceRoles.id, roleId),
        eq(workspaceRoles.workspaceId, workspaceId),
        isNull(workspaceRoles.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findWorkspacePolicyLimits(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({
      maxPoAmountIdr: workspaceAiPolicies.maxPoAmountIdr,
      maxDiscountPercent: workspaceAiPolicies.maxDiscountPercent,
      managerMaxPoAmountIdr: workspaceAiPolicies.managerMaxPoAmountIdr,
      managerMaxDiscountPercent: workspaceAiPolicies.managerMaxDiscountPercent
    })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return rows[0] ?? null
}

export async function findRoleBySlug(db: AppDatabase, workspaceId: string, slug: string) {
  const rows = await db
    .select({ id: workspaceRoles.id })
    .from(workspaceRoles)
    .where(
      and(
        eq(workspaceRoles.workspaceId, workspaceId),
        eq(workspaceRoles.slug, slug),
        isNull(workspaceRoles.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function countActiveMembersByRole(
  db: AppDatabase,
  workspaceId: string,
  roleId: string
): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.roleId, roleId),
        isNull(workspaceMembers.deletedAt)
      )
    )
  return Number(rows[0]?.total ?? 0)
}

export async function createRoleBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    slug: string
    name: string
    description: string | null
    permissionsJson: string
    maxPoAmountIdr: number | null
    maxDiscountPercent: number | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(workspaceRoles).values({
      id: params.id,
      workspaceId: params.workspaceId,
      systemKey: null,
      slug: params.slug,
      name: params.name,
      description: params.description,
      isSystem: false,
      permissionsJson: params.permissionsJson,
      maxPoAmountIdr: params.maxPoAmountIdr,
      maxDiscountPercent: params.maxDiscountPercent,
      createdBy: params.actorId,
      updatedBy: params.actorId,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'workspace_role_created',
      entityType: 'workspace_role',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updateRoleBatch(
  db: AppDatabase,
  params: {
    roleId: string
    workspaceId: string
    actorId: string
    actorRole: string
    updates: {
      name?: string
      slug?: string
      description?: string | null
      permissionsJson?: string
      maxPoAmountIdr?: number | null
      maxDiscountPercent?: number | null
    }
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(workspaceRoles)
      .set({
        ...params.updates,
        updatedBy: params.actorId,
        updatedAt: params.now
      })
      .where(
        and(
          eq(workspaceRoles.id, params.roleId),
          eq(workspaceRoles.workspaceId, params.workspaceId),
          isNull(workspaceRoles.deletedAt)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'workspace_role_updated',
      entityType: 'workspace_role',
      entityId: params.roleId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeleteRoleBatch(
  db: AppDatabase,
  params: {
    roleId: string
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
      .update(workspaceRoles)
      .set({
        deletedAt: params.now,
        deletedBy: params.actorId,
        updatedBy: params.actorId,
        updatedAt: params.now
      })
      .where(
        and(
          eq(workspaceRoles.id, params.roleId),
          eq(workspaceRoles.workspaceId, params.workspaceId),
          isNull(workspaceRoles.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'workspace_role',
      entityId: params.roleId,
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
      action: 'workspace_role_soft_deleted',
      entityType: 'workspace_role',
      entityId: params.roleId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
