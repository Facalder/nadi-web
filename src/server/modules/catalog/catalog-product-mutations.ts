import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { buildEnsureCategoryStatements } from '@/server/db/product-category-helpers'
import {
  auditLogs,
  productIngredients,
  products,
  stockMovements,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { ProductItemType, ProductUnit } from '@/shared/enums'
import { buildReplaceProductGroups } from './catalog-option-mutations'
import type { ProductIngredientInput } from './catalog.types'

export async function createProductBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    sku: string | null
    name: string
    category: string
    imageUrl: string | null
    itemType: ProductItemType
    unit: ProductUnit
    requiresKitchen: boolean
    sellPriceIdr: number
    costPriceIdr: number
    stockQty: number
    minStockThreshold: number
    maxStockThreshold: number | null
    isActive: boolean
    ingredients: ProductIngredientInput[]
    optionGroupIds: string[]
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    ...buildEnsureCategoryStatements(
      db,
      params.workspaceId,
      [{ name: params.category, itemType: params.itemType }],
      params.now
    ),
    db.insert(products).values({
      id: params.id,
      workspaceId: params.workspaceId,
      sku: params.sku,
      name: params.name,
      category: params.category,
      imageUrl: params.imageUrl,
      itemType: params.itemType,
      unit: params.unit,
      requiresKitchen: params.requiresKitchen,
      sellPriceIdr: params.sellPriceIdr,
      costPriceIdr: params.costPriceIdr,
      stockQty: params.stockQty,
      minStockThreshold: params.minStockThreshold,
      maxStockThreshold: params.maxStockThreshold,
      isActive: params.isActive,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'product_created',
      entityType: 'product',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]

  if (params.stockQty !== 0) {
    stmts.push(
      db.insert(stockMovements).values({
        workspaceId: params.workspaceId,
        productId: params.id,
        movementType: 'manual_adjustment',
        qtyDelta: params.stockQty,
        qtyAfter: params.stockQty,
        referenceType: 'product_init',
        referenceId: params.id,
        actorId: params.actorId,
        createdAt: params.now
      })
    )
  }

  if (params.optionGroupIds.length > 0) {
    stmts.push(
      ...buildReplaceProductGroups(db, {
        ...params,
        productId: params.id,
        groupIds: params.optionGroupIds
      })
    )
  }

  if (params.ingredients.length > 0) {
    stmts.push(
      ...buildInsertStatements(
        db,
        productIngredients,
        params.ingredients.map((ing) => ({
          workspaceId: params.workspaceId,
          productId: params.id,
          ingredientId: ing.ingredientId,
          qtyRequired: ing.qtyRequired,
          createdAt: params.now,
          updatedAt: params.now
        }))
      )
    )
  }

  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}

export async function updateProductBatch(
  db: AppDatabase,
  params: {
    productId: string
    workspaceId: string
    nextItemType: ProductItemType
    updates: {
      sku?: string | null
      name?: string
      category?: string
      imageUrl?: string | null
      itemType?: ProductItemType
      unit?: ProductUnit
      requiresKitchen?: boolean
      sellPriceIdr?: number
      costPriceIdr?: number
      minStockThreshold?: number
      maxStockThreshold?: number | null
      isActive?: boolean
    }
    replaceIngredients?: ProductIngredientInput[]
    replaceOptionGroupIds?: string[]
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    db
      .update(products)
      .set({
        ...params.updates,
        catalogVersion: sql`${products.catalogVersion} + 1`,
        updatedAt: params.now
      })
      .where(
        and(
          eq(products.id, params.productId),
          eq(products.workspaceId, params.workspaceId),
          isNull(products.deletedAt)
        )
      ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'product_updated',
      entityType: 'product',
      entityId: params.productId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]

  if (params.updates.category) {
    stmts.push(
      ...buildEnsureCategoryStatements(
        db,
        params.workspaceId,
        [{ name: params.updates.category, itemType: params.nextItemType }],
        params.now
      )
    )
  }

  if (params.replaceOptionGroupIds !== undefined) {
    stmts.push(
      ...buildReplaceProductGroups(db, { ...params, groupIds: params.replaceOptionGroupIds })
    )
  }

  if (params.replaceIngredients !== undefined) {
    stmts.push(
      db
        .update(productIngredients)
        .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
        .where(
          and(
            eq(productIngredients.workspaceId, params.workspaceId),
            eq(productIngredients.productId, params.productId),
            isNull(productIngredients.deletedAt)
          )
        )
    )
    if (params.replaceIngredients.length > 0) {
      stmts.push(
        ...buildInsertStatements(
          db,
          productIngredients,
          params.replaceIngredients.map((ing) => ({
            workspaceId: params.workspaceId,
            productId: params.productId,
            ingredientId: ing.ingredientId,
            qtyRequired: ing.qtyRequired,
            createdAt: params.now,
            updatedAt: params.now
          }))
        )
      )
    }
  }

  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}
