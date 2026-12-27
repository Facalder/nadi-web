import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import {
  DEFAULT_MATERIAL_CATEGORY,
  DEFAULT_PRODUCT_CATEGORY,
  getDefaultCategory
} from '@/shared/constants'
import type { ProductItemType } from '@/shared/enums'
import type { AppDatabase } from './client'
import { productCategories } from './schema'

export type CategoryNameResolver = (
  raw: string | null | undefined,
  itemType?: ProductItemType
) => string

export type CategoryEnsureEntry = {
  name: string
  itemType: ProductItemType
}

export function createCategoryNameResolver(existingNames: readonly string[]): CategoryNameResolver {
  const canonical = new Map([
    [DEFAULT_PRODUCT_CATEGORY.toLowerCase(), DEFAULT_PRODUCT_CATEGORY],
    [DEFAULT_MATERIAL_CATEGORY.toLowerCase(), DEFAULT_MATERIAL_CATEGORY]
  ])
  for (const name of existingNames) canonical.set(name.toLowerCase(), name)
  return (raw, itemType = 'finished_good') => {
    const name = raw?.trim() || getDefaultCategory(itemType)
    const known = canonical.get(name.toLowerCase())
    if (known) return known
    canonical.set(name.toLowerCase(), name)
    return name
  }
}

export async function loadCategoryNameResolver(
  db: AppDatabase,
  workspaceId: string
): Promise<CategoryNameResolver> {
  const rows = await db
    .select({ name: productCategories.name })
    .from(productCategories)
    .where(and(eq(productCategories.workspaceId, workspaceId), isNull(productCategories.deletedAt)))
  return createCategoryNameResolver(rows.map((row) => row.name))
}

export function buildEnsureCategoryStatements(
  db: AppDatabase,
  workspaceId: string,
  entries: readonly CategoryEnsureEntry[],
  now: Date
): BatchItem<'sqlite'>[] {
  const unique = new Map<string, CategoryEnsureEntry>()
  for (const entry of entries) {
    const key = entry.name.toLowerCase()
    if (!unique.has(key)) unique.set(key, entry)
  }
  return Array.from(unique.values()).map(({ name, itemType }) =>
    db
      .insert(productCategories)
      .values({
        workspaceId,
        name,
        itemType,
        sortOrder: sql`(SELECT COALESCE(MAX(sort_order) + 1, 0) FROM product_categories WHERE workspace_id = ${workspaceId} AND item_type = ${itemType} AND deleted_at IS NULL)`,
        createdAt: now,
        updatedAt: now
      })
      .onConflictDoNothing()
  )
}
