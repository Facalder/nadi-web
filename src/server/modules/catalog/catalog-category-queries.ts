import 'server-only'
import { and, asc, count, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import { buildEnsureCategoryStatements } from '@/server/db/product-category-helpers'
import {
  auditLogs,
  productCategories,
  products,
  trash,
  workspaceAiPolicies
} from '@/server/db/schema'
import { getDefaultCategory } from '@/shared/constants'
import type { ProductItemType } from '@/shared/enums'

type MutationContext = {
  workspaceId: string
  actorId: string
  actorRole: string
  requestId?: string
  now: Date
}

export async function listCategoriesWithCounts(
  db: AppDatabase,
  workspaceId: string,
  itemType?: ProductItemType
) {
  const filters = [
    eq(productCategories.workspaceId, workspaceId),
    isNull(productCategories.deletedAt)
  ]
  if (itemType) filters.push(eq(productCategories.itemType, itemType))
  return db
    .select({
      id: productCategories.id,
      name: productCategories.name,
      itemType: productCategories.itemType,
      sortOrder: productCategories.sortOrder,
      productCount: count(products.id)
    })
    .from(productCategories)
    .leftJoin(
      products,
      and(
        eq(products.workspaceId, productCategories.workspaceId),
        eq(products.category, productCategories.name),
        isNull(products.deletedAt),
        isNull(products.archivedAt)
      )
    )
    .where(and(...filters))
    .groupBy(productCategories.id)
    .orderBy(asc(productCategories.sortOrder), asc(productCategories.name))
}

function activeCategoryFilter(workspaceId: string, categoryId: string) {
  return and(
    eq(productCategories.id, categoryId),
    eq(productCategories.workspaceId, workspaceId),
    isNull(productCategories.deletedAt)
  )
}

function buildAudit(
  db: AppDatabase,
  ctx: MutationContext,
  action: string,
  categoryId: string
): BatchItem<'sqlite'> {
  return db.insert(auditLogs).values({
    workspaceId: ctx.workspaceId,
    requestId: ctx.requestId ?? null,
    eventCategory: action.endsWith('soft_deleted') ? 'trash' : 'pos',
    action,
    entityType: 'product_category',
    entityId: categoryId,
    actorId: ctx.actorId,
    actorRole: ctx.actorRole,
    executionStatus: 'success',
    occurredAt: ctx.now
  })
}

function buildMoveProducts(
  db: AppDatabase,
  ctx: MutationContext,
  fromName: string,
  toName: string
): BatchItem<'sqlite'>[] {
  return [
    db
      .update(products)
      .set({
        category: toName,
        catalogVersion: sql`${products.catalogVersion} + 1`,
        updatedAt: ctx.now
      })
      .where(and(eq(products.workspaceId, ctx.workspaceId), eq(products.category, fromName))),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: ctx.now, updatedAt: ctx.now })
      .where(eq(workspaceAiPolicies.workspaceId, ctx.workspaceId))
  ]
}

export async function createCategoryBatch(
  db: AppDatabase,
  ctx: MutationContext,
  category: { id: string; name: string; itemType: ProductItemType; sortOrder: number }
): Promise<void> {
  await db.batch([
    db.insert(productCategories).values({
      ...category,
      workspaceId: ctx.workspaceId,
      createdAt: ctx.now,
      updatedAt: ctx.now
    }),
    buildAudit(db, ctx, 'product_category_created', category.id)
  ])
}

export async function renameCategoryBatch(
  db: AppDatabase,
  ctx: MutationContext,
  params: { categoryId: string; fromName: string; toName: string }
): Promise<void> {
  await db.batch([
    db
      .update(productCategories)
      .set({ name: params.toName, updatedAt: ctx.now })
      .where(activeCategoryFilter(ctx.workspaceId, params.categoryId)),
    ...buildMoveProducts(db, ctx, params.fromName, params.toName),
    buildAudit(db, ctx, 'product_category_renamed', params.categoryId)
  ])
}

export async function reorderCategoriesBatch(
  db: AppDatabase,
  ctx: MutationContext,
  categoryIds: readonly string[]
): Promise<void> {
  const [first, ...rest] = categoryIds.map((id, sortOrder) =>
    db
      .update(productCategories)
      .set({ sortOrder, updatedAt: ctx.now })
      .where(activeCategoryFilter(ctx.workspaceId, id))
  )
  await db.batch([first, ...rest])
}

export async function softDeleteCategoryBatch(
  db: AppDatabase,
  ctx: MutationContext,
  params: { categoryId: string; name: string; itemType: ProductItemType; purgeAfter: Date }
): Promise<void> {
  const fallbackCategory = getDefaultCategory(params.itemType)
  await db.batch([
    db
      .update(productCategories)
      .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
      .where(activeCategoryFilter(ctx.workspaceId, params.categoryId)),
    ...buildEnsureCategoryStatements(
      db,
      ctx.workspaceId,
      [{ name: fallbackCategory, itemType: params.itemType }],
      ctx.now
    ),
    ...buildMoveProducts(db, ctx, params.name, fallbackCategory),
    db.insert(trash).values({
      workspaceId: ctx.workspaceId,
      entityType: 'product_category',
      entityId: params.categoryId,
      displayName: params.name,
      snapshotJson: JSON.stringify({
        id: params.categoryId,
        name: params.name,
        itemType: params.itemType
      }),
      deletedBy: ctx.actorId,
      deletedAt: ctx.now,
      purgeAfter: params.purgeAfter
    }),
    buildAudit(db, ctx, 'product_category_soft_deleted', params.categoryId)
  ])
}
