import 'server-only'
import { and, desc, eq, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { availableQtySql } from '@/server/db/recipe-stock'
import { productIngredients, products, workspaces } from '@/server/db/schema'
import type { ProductItemType } from '@/shared/enums'

const PRODUCT_SELECT_FIELDS = {
  id: products.id,
  workspaceId: products.workspaceId,
  sku: products.sku,
  name: products.name,
  category: products.category,
  imageUrl: products.imageUrl,
  itemType: products.itemType,
  unit: products.unit,
  requiresKitchen: products.requiresKitchen,
  sellPriceIdr: products.sellPriceIdr,
  costPriceIdr: products.costPriceIdr,
  stockQty: products.stockQty,
  availableQty: availableQtySql,
  minStockThreshold: products.minStockThreshold,
  maxStockThreshold: products.maxStockThreshold,
  isActive: products.isActive,
  catalogVersion: products.catalogVersion,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt
}

export async function listProductsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    likePattern?: string | null
    category?: string
    itemType?: ProductItemType
    activeOnly?: boolean
    lowStockOnly?: boolean
    archived?: boolean
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(products.workspaceId, params.workspaceId),
    isNull(products.deletedAt),
    params.archived ? isNotNull(products.archivedAt) : isNull(products.archivedAt)
  ]
  if (params.likePattern) {
    const searchFilter = or(
      sql`${products.name} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${products.sku} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${products.category} LIKE ${params.likePattern} ESCAPE '\\'`
    )
    if (searchFilter) {
      conditions.push(searchFilter)
    }
  }
  if (params.category) {
    conditions.push(eq(products.category, params.category))
  }
  if (params.itemType) {
    conditions.push(eq(products.itemType, params.itemType))
  }
  if (params.activeOnly) {
    conditions.push(eq(products.isActive, true))
  }
  if (params.lowStockOnly) {
    conditions.push(sql`${availableQtySql} <= ${products.minStockThreshold}`)
  }
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      lt(products.createdAt, params.cursorCreatedAt),
      and(eq(products.createdAt, params.cursorCreatedAt), lt(products.id, params.cursorId))
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }
  return db
    .select(PRODUCT_SELECT_FIELDS)
    .from(products)
    .where(and(...conditions))
    .orderBy(desc(products.createdAt), desc(products.id))
    .limit(params.limit + 1)
}

export async function findProductById(db: AppDatabase, workspaceId: string, productId: string) {
  const rows = await db
    .select(PRODUCT_SELECT_FIELDS)
    .from(products)
    .where(
      and(
        eq(products.id, productId),
        eq(products.workspaceId, workspaceId),
        isNull(products.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findProductBySku(
  db: AppDatabase,
  workspaceId: string,
  sku: string,
  excludeProductId?: string
) {
  const conditions = [
    eq(products.workspaceId, workspaceId),
    eq(products.sku, sku),
    isNull(products.deletedAt)
  ]
  if (excludeProductId) {
    conditions.push(ne(products.id, excludeProductId))
  }
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(and(...conditions))
    .limit(1)
  return rows[0] ?? null
}

export async function findProductByImageUrl(
  db: AppDatabase,
  workspaceId: string,
  imageUrl: string,
  excludeProductId?: string
) {
  const conditions = [
    eq(products.workspaceId, workspaceId),
    eq(products.imageUrl, imageUrl),
    isNull(products.deletedAt)
  ]
  if (excludeProductId) {
    conditions.push(ne(products.id, excludeProductId))
  }
  const rows = await db
    .select({ name: products.name })
    .from(products)
    .where(and(...conditions))
    .limit(1)
  return rows[0] ?? null
}

export async function findActiveProductsByIds(
  db: AppDatabase,
  workspaceId: string,
  productIds: string[]
) {
  if (productIds.length === 0) {
    return []
  }
  return db
    .select({
      id: products.id,
      name: products.name,
      itemType: products.itemType,
      stockQty: products.stockQty
    })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, workspaceId),
        inIds(products.id, productIds),
        isNull(products.deletedAt)
      )
    )
}

export async function listIngredientsForProducts(
  db: AppDatabase,
  workspaceId: string,
  productIds: string[]
) {
  if (productIds.length === 0) {
    return []
  }
  return db
    .select({
      id: productIngredients.id,
      productId: productIngredients.productId,
      ingredientId: productIngredients.ingredientId,
      ingredientName: products.name,
      unit: products.unit,
      qtyRequired: productIngredients.qtyRequired
    })
    .from(productIngredients)
    .innerJoin(products, eq(productIngredients.ingredientId, products.id))
    .where(
      and(
        eq(productIngredients.workspaceId, workspaceId),
        inIds(productIngredients.productId, productIds),
        isNull(productIngredients.deletedAt),
        isNull(products.deletedAt)
      )
    )
}

export async function findWorkspaceBusinessType(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({ businessType: workspaces.businessType })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0]?.businessType ?? null
}

export async function listActiveSkusInWorkspace(db: AppDatabase, workspaceId: string) {
  return db
    .select({ sku: products.sku })
    .from(products)
    .where(and(eq(products.workspaceId, workspaceId), isNull(products.deletedAt)))
}
