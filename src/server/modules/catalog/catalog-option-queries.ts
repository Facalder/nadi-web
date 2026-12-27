import 'server-only'
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { menuOptionGroups, menuOptions, productOptionGroups, products } from '@/server/db/schema'

export async function listOptionGroupRows(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: menuOptionGroups.id,
      name: menuOptionGroups.name,
      minSelect: menuOptionGroups.minSelect,
      maxSelect: menuOptionGroups.maxSelect,
      productCount: count(products.id)
    })
    .from(menuOptionGroups)
    .leftJoin(
      productOptionGroups,
      and(
        eq(productOptionGroups.groupId, menuOptionGroups.id),
        isNull(productOptionGroups.deletedAt)
      )
    )
    .leftJoin(
      products,
      and(eq(products.id, productOptionGroups.productId), isNull(products.deletedAt))
    )
    .where(and(eq(menuOptionGroups.workspaceId, workspaceId), isNull(menuOptionGroups.deletedAt)))
    .groupBy(menuOptionGroups.id)
    .orderBy(asc(menuOptionGroups.name), asc(menuOptionGroups.id))
}

export async function listOptionRows(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: menuOptions.id,
      groupId: menuOptions.groupId,
      name: menuOptions.name,
      priceDeltaIdr: menuOptions.priceDeltaIdr,
      isActive: menuOptions.isActive,
      ingredientId: products.id,
      ingredientName: products.name,
      ingredientUnit: products.unit,
      ingredientStockQty: products.stockQty,
      ingredientQty: menuOptions.ingredientQty
    })
    .from(menuOptions)
    .leftJoin(products, and(eq(products.id, menuOptions.ingredientId), isNull(products.deletedAt)))
    .where(and(eq(menuOptions.workspaceId, workspaceId), isNull(menuOptions.deletedAt)))
    .orderBy(asc(menuOptions.sortOrder), asc(menuOptions.id))
}

export async function listProductGroupLinks(
  db: AppDatabase,
  workspaceId: string,
  productIds: string[]
) {
  if (productIds.length === 0) {
    return []
  }
  return db
    .select({ productId: productOptionGroups.productId, groupId: productOptionGroups.groupId })
    .from(productOptionGroups)
    .innerJoin(
      menuOptionGroups,
      and(eq(menuOptionGroups.id, productOptionGroups.groupId), isNull(menuOptionGroups.deletedAt))
    )
    .where(
      and(
        eq(productOptionGroups.workspaceId, workspaceId),
        inIds(productOptionGroups.productId, productIds),
        isNull(productOptionGroups.deletedAt)
      )
    )
    .orderBy(asc(productOptionGroups.sortOrder))
}

export async function listActiveGroupIds(
  db: AppDatabase,
  workspaceId: string,
  groupIds: string[]
): Promise<string[]> {
  if (groupIds.length === 0) {
    return []
  }
  const rows = await db
    .select({ id: menuOptionGroups.id })
    .from(menuOptionGroups)
    .where(
      and(
        eq(menuOptionGroups.workspaceId, workspaceId),
        inIds(menuOptionGroups.id, groupIds),
        isNull(menuOptionGroups.deletedAt)
      )
    )
  return rows.map((row) => row.id)
}

export async function listOptionNamesUsingIngredient(
  db: AppDatabase,
  workspaceId: string,
  ingredientId: string
): Promise<string[]> {
  const rows = await db
    .select({ groupName: menuOptionGroups.name, name: menuOptions.name })
    .from(menuOptions)
    .innerJoin(
      menuOptionGroups,
      and(eq(menuOptionGroups.id, menuOptions.groupId), isNull(menuOptionGroups.deletedAt))
    )
    .where(
      and(
        eq(menuOptions.workspaceId, workspaceId),
        eq(menuOptions.ingredientId, ingredientId),
        isNull(menuOptions.deletedAt)
      )
    )
    .limit(3)
  return rows.map((row) => `${row.groupName}: ${row.name}`)
}
