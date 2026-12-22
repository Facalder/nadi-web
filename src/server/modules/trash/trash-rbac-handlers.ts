import 'server-only'
import { and, count, eq, isNotNull, isNull, ne } from 'drizzle-orm'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import { user, workspaceMembers, workspaceRoles } from '@/server/db/schema'
import { assertNoActiveRow, hasNoRefs, type TrashEntityHandler } from './trash-shared'

export const TRASH_RBAC_HANDLERS: Record<
  'workspace_role' | 'workspace_member',
  TrashEntityHandler
> = {
  workspace_role: {
    cacheNamespace: (workspaceId) => `rbac:${workspaceId}`,
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: workspaceRoles.id, slug: workspaceRoles.slug })
        .from(workspaceRoles)
        .where(
          and(
            eq(workspaceRoles.id, entityId),
            eq(workspaceRoles.workspaceId, workspaceId),
            isNotNull(workspaceRoles.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Role di sampah tidak ditemukan')
      }
      await assertNoActiveRow(
        db
          .select({ id: workspaceRoles.id })
          .from(workspaceRoles)
          .where(
            and(
              eq(workspaceRoles.workspaceId, workspaceId),
              eq(workspaceRoles.slug, row.slug),
              isNull(workspaceRoles.deletedAt),
              ne(workspaceRoles.id, entityId)
            )
          )
          .limit(1),
        'Slug role sudah dipakai oleh role aktif lain'
      )
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(workspaceRoles)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(workspaceRoles.id, entityId), eq(workspaceRoles.workspaceId, workspaceId))),
    canPurge: async (db, workspaceId, entityId) =>
      hasNoRefs(
        db
          .select({ total: count() })
          .from(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.roleId, entityId)
            )
          )
      ),
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(workspaceRoles)
        .where(
          and(
            eq(workspaceRoles.id, entityId),
            eq(workspaceRoles.workspaceId, workspaceId),
            isNotNull(workspaceRoles.deletedAt)
          )
        )
  },
  workspace_member: {
    cacheNamespace: (workspaceId) => `rbac:${workspaceId}`,
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({
          id: workspaceMembers.id,
          userId: workspaceMembers.userId,
          roleId: workspaceMembers.roleId,
          employeeCode: workspaceMembers.employeeCode
        })
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.id, entityId),
            eq(workspaceMembers.workspaceId, workspaceId),
            isNotNull(workspaceMembers.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Data anggota di sampah tidak ditemukan')
      }
      const [activeUser, activeRole] = await Promise.all([
        db
          .select({ id: user.id })
          .from(user)
          .where(and(eq(user.id, row.userId), isNull(user.deletedAt)))
          .limit(1),
        db
          .select({ id: workspaceRoles.id })
          .from(workspaceRoles)
          .where(
            and(
              eq(workspaceRoles.id, row.roleId),
              eq(workspaceRoles.workspaceId, workspaceId),
              isNull(workspaceRoles.deletedAt)
            )
          )
          .limit(1)
      ])
      if (!activeUser[0]) {
        throw new ConflictError('Akun pengguna anggota ini sudah dihapus', 'RESTORE_CONFLICT')
      }
      if (!activeRole[0]) {
        throw new ConflictError(
          'Role anggota ini sudah dihapus; pulihkan role terlebih dahulu',
          'RESTORE_CONFLICT'
        )
      }
      await assertNoActiveRow(
        db
          .select({ id: workspaceMembers.id })
          .from(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, row.userId),
              isNull(workspaceMembers.deletedAt)
            )
          )
          .limit(1),
        'Pengguna ini sudah terdaftar aktif di workspace'
      )
      if (row.employeeCode) {
        await assertNoActiveRow(
          db
            .select({ id: workspaceMembers.id })
            .from(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, workspaceId),
                eq(workspaceMembers.employeeCode, row.employeeCode),
                isNull(workspaceMembers.deletedAt)
              )
            )
            .limit(1),
          'Kode karyawan sudah dipakai oleh anggota aktif lain'
        )
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(workspaceMembers)
        .set({ deletedAt: null, deletedBy: null, isActive: true, updatedAt: now })
        .where(
          and(eq(workspaceMembers.id, entityId), eq(workspaceMembers.workspaceId, workspaceId))
        ),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.id, entityId),
            eq(workspaceMembers.workspaceId, workspaceId),
            isNotNull(workspaceMembers.deletedAt)
          )
        )
  }
}
