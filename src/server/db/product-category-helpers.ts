import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { DEFAULT_PRODUCT_CATEGORY } from '@/shared/constants'
import type { AppDatabase } from './client'
import { productCategories } from './schema'

export type CategoryNameResolver = (raw: string | null | undefined) => string

export function createCategoryNameResolver(existingNames: readonly string[]): CategoryNameResolver {
  const canonical = new Map([[DEFAULT_PRODUCT_CATEGORY.toLowerCase(), DEFAULT_PRODUCT_CATEGORY]])
  for (const name of existingNames) canonical.set(name.toLowerCase(), name)
  return (raw) => {
    const name = raw?.trim() || DEFAULT_PRODUCT_CATEGORY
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
  names: readonly string[],
  now: Date
): BatchItem<'sqlite'>[] {
  return Array.from(new Set(names)).map((name) =>
    db
      .insert(productCategories)
      .values({
        workspaceId,
        name,
        sortOrder: sql`(SELECT COALESCE(MAX(sort_order) + 1, 0) FROM product_categories WHERE workspace_id = ${workspaceId} AND deleted_at IS NULL)`,
        createdAt: now,
        updatedAt: now
      })
      .onConflictDoNothing()
  )
}
