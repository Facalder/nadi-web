import 'server-only'
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { NotFoundError } from '@/server/api/errors'
import { menuOptionGroups, productCategories } from '@/server/db/schema'
import { assertNoActiveRow, type TrashEntityHandler } from './trash-shared'

type MenuTrashKey = 'product_category' | 'menu_option_group'

export const TRASH_MENU_HANDLERS: Record<MenuTrashKey, TrashEntityHandler> = {
  menu_option_group: {
    cacheNamespace: () => 'catalog',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: menuOptionGroups.id })
        .from(menuOptionGroups)
        .where(
          and(
            eq(menuOptionGroups.id, entityId),
            eq(menuOptionGroups.workspaceId, workspaceId),
            isNotNull(menuOptionGroups.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Pilihan menu di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(menuOptionGroups)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(
          and(eq(menuOptionGroups.id, entityId), eq(menuOptionGroups.workspaceId, workspaceId))
        ),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(menuOptionGroups)
        .where(
          and(
            eq(menuOptionGroups.id, entityId),
            eq(menuOptionGroups.workspaceId, workspaceId),
            isNotNull(menuOptionGroups.deletedAt)
          )
        )
  },
  product_category: {
    cacheNamespace: () => 'catalog',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ name: productCategories.name })
        .from(productCategories)
        .where(
          and(
            eq(productCategories.id, entityId),
            eq(productCategories.workspaceId, workspaceId),
            isNotNull(productCategories.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Kategori di sampah tidak ditemukan')
      }
      await assertNoActiveRow(
        db
          .select({ id: productCategories.id })
          .from(productCategories)
          .where(
            and(
              eq(productCategories.workspaceId, workspaceId),
              sql`${productCategories.name} = ${row.name} COLLATE NOCASE`,
              isNull(productCategories.deletedAt)
            )
          )
          .limit(1),
        'Nama kategori sudah dipakai kategori aktif lain'
      )
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(productCategories)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(
          and(eq(productCategories.id, entityId), eq(productCategories.workspaceId, workspaceId))
        ),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(productCategories)
        .where(
          and(
            eq(productCategories.id, entityId),
            eq(productCategories.workspaceId, workspaceId),
            isNotNull(productCategories.deletedAt)
          )
        )
  }
}
