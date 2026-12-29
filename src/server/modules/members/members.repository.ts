import 'server-only'
import { and, asc, count, eq, gt, isNull, ne, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { user, workspaceMembers, workspaceRoles, workspaces } from '@/server/db/schema'

const MEMBER_SELECT_FIELDS = {
  id: workspaceMembers.id,
  workspaceId: workspaceMembers.workspaceId,
  userId: workspaceMembers.userId,
  name: user.name,
  email: user.email,
  emailVerified: user.emailVerified,
  userRole: user.role,
  mustChangePassword: user.mustChangePassword,
  provisionedBy: user.provisionedBy,
  roleId: workspaceRoles.id,
  roleSlug: workspaceRoles.slug,
  roleName: workspaceRoles.name,
  systemKey: workspaceRoles.systemKey,
  permissionsJson: workspaceRoles.permissionsJson,
  roleMaxPoAmountIdr: workspaceRoles.maxPoAmountIdr,
  roleMaxDiscountPercent: workspaceRoles.maxDiscountPercent,
  employeeCode: workspaceMembers.employeeCode,
  jobTitle: workspaceMembers.jobTitle,
  extraPermissionsJson: workspaceMembers.extraPermissionsJson,
  isActive: workspaceMembers.isActive,
  joinedAt: workspaceMembers.joinedAt,
  createdAt: workspaceMembers.createdAt
}

export async function listMembersCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    likePattern?: string | null
    activeOnly?: boolean
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(workspaceMembers.workspaceId, params.workspaceId),
    isNull(workspaceMembers.deletedAt),
    isNull(user.deletedAt),
    isNull(workspaceRoles.deletedAt)
  ]
  if (params.likePattern) {
    const searchFilter = or(
      sql`${user.name} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${user.email} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${workspaceMembers.employeeCode} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${workspaceMembers.jobTitle} LIKE ${params.likePattern} ESCAPE '\\'`
    )
    if (searchFilter) {
      conditions.push(searchFilter)
    }
  }
  if (params.activeOnly) {
    conditions.push(eq(workspaceMembers.isActive, true))
  }
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      gt(workspaceMembers.createdAt, params.cursorCreatedAt),
      and(
        eq(workspaceMembers.createdAt, params.cursorCreatedAt),
        gt(workspaceMembers.id, params.cursorId)
      )
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }

  return db
    .select(MEMBER_SELECT_FIELDS)
    .from(workspaceMembers)
    .innerJoin(user, eq(workspaceMembers.userId, user.id))
    .innerJoin(workspaceRoles, eq(workspaceMembers.roleId, workspaceRoles.id))
    .where(and(...conditions))
    .orderBy(asc(workspaceMembers.createdAt), asc(workspaceMembers.id))
    .limit(params.limit + 1)
}

export async function findMemberDetailById(db: AppDatabase, workspaceId: string, memberId: string) {
  const rows = await db
    .select({
      ...MEMBER_SELECT_FIELDS,
      workspaceOwnerId: workspaces.ownerId
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .innerJoin(user, eq(workspaceMembers.userId, user.id))
    .innerJoin(workspaceRoles, eq(workspaceMembers.roleId, workspaceRoles.id))
    .where(
      and(
        eq(workspaceMembers.id, memberId),
        eq(workspaceMembers.workspaceId, workspaceId),
        isNull(workspaceMembers.deletedAt),
        isNull(workspaces.deletedAt),
        isNull(user.deletedAt),
        isNull(workspaceRoles.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findRoleInWorkspace(db: AppDatabase, workspaceId: string, roleId: string) {
  const rows = await db
    .select({
      id: workspaceRoles.id,
      slug: workspaceRoles.slug,
      name: workspaceRoles.name,
      systemKey: workspaceRoles.systemKey,
      permissionsJson: workspaceRoles.permissionsJson,
      maxPoAmountIdr: workspaceRoles.maxPoAmountIdr,
      maxDiscountPercent: workspaceRoles.maxDiscountPercent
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

export async function findUserByEmail(db: AppDatabase, email: string) {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1)
  return rows[0] ?? null
}

export async function findMemberByEmployeeCode(
  db: AppDatabase,
  workspaceId: string,
  employeeCode: string
) {
  const rows = await db
    .select({ id: workspaceMembers.id })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.employeeCode, employeeCode),
        isNull(workspaceMembers.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function countOtherWorkspaceMemberships(
  db: AppDatabase,
  userId: string,
  excludeWorkspaceId: string
): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.userId, userId),
        ne(workspaceMembers.workspaceId, excludeWorkspaceId),
        isNull(workspaceMembers.deletedAt)
      )
    )
  return Number(rows[0]?.total ?? 0)
}
