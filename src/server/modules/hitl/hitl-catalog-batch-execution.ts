import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildEnsureCategoryStatements } from '@/server/db/product-category-helpers'
import { productIngredients, products } from '@/server/db/schema'
import { catalogBatchPayloadSchema, type CatalogBatchPayload } from '@/shared/catalog-batch-schemas'
import { DEFAULT_MATERIAL_CATEGORY } from '@/shared/constants'
import {
  appendBatchArchiveAndDeleteStatements,
  appendBatchUpdateStatements
} from './hitl-catalog-batch-ops'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'

function appendCreateStatements(
  ctx: BuildExecutionContext,
  stmts: BatchItem<'sqlite'>[],
  newIngredients: CatalogBatchPayload['newIngredients'],
  newMenus: CatalogBatchPayload['newMenus'],
  excluded: Set<string>
): Map<string, string> {
  const categoryEntries = [
    ...(newIngredients.length > 0
      ? [{ name: DEFAULT_MATERIAL_CATEGORY, itemType: 'raw_material' as const }]
      : []),
    ...newMenus.map((menu) => ({ name: menu.category, itemType: 'finished_good' as const }))
  ]
  if (categoryEntries.length > 0) {
    stmts.push(...buildEnsureCategoryStatements(ctx.db, ctx.workspaceId, categoryEntries, ctx.now))
  }

  const ingredientIdMap = new Map<string, string>()
  for (const ing of newIngredients) {
    const dbId = crypto.randomUUID()
    ingredientIdMap.set(ing.id, dbId)
    stmts.push(
      ctx.db.insert(products).values({
        id: dbId,
        workspaceId: ctx.workspaceId,
        sku: ing.sku,
        name: ing.name,
        category: DEFAULT_MATERIAL_CATEGORY,
        itemType: 'raw_material',
        unit: ing.unit,
        requiresKitchen: false,
        sellPriceIdr: 0,
        costPriceIdr: ing.costPriceIdr,
        stockQty: ing.stockQty,
        minStockThreshold: ing.minStockThreshold,
        isActive: true,
        catalogVersion: 1,
        createdAt: ctx.now,
        updatedAt: ctx.now
      })
    )
  }

  for (const menu of newMenus) {
    const menuId = menu.completeRecipeForId ?? crypto.randomUUID()
    if (!menu.completeRecipeForId) {
      stmts.push(
        ctx.db.insert(products).values({
          id: menuId,
          workspaceId: ctx.workspaceId,
          sku: menu.sku,
          name: menu.name,
          category: menu.category,
          itemType: 'finished_good',
          unit: 'porsi',
          requiresKitchen: menu.requiresKitchen,
          sellPriceIdr: menu.sellPriceIdr,
          costPriceIdr: menu.costPriceIdr,
          stockQty: 0,
          minStockThreshold: 0,
          isActive: true,
          catalogVersion: 1,
          createdAt: ctx.now,
          updatedAt: ctx.now
        })
      )
    }
    for (const line of menu.ingredients) {
      if (line.isNewIngredient && excluded.has(line.ingredientId)) continue
      const resolvedIngId = line.isNewIngredient
        ? ingredientIdMap.get(line.ingredientId)
        : line.ingredientId
      if (!resolvedIngId) continue
      stmts.push(
        ctx.db.insert(productIngredients).values({
          workspaceId: ctx.workspaceId,
          productId: menuId,
          ingredientId: resolvedIngId,
          qtyRequired: line.qtyRequired,
          createdAt: ctx.now,
          updatedAt: ctx.now
        })
      )
    }
  }
  return ingredientIdMap
}

export async function buildCatalogBatchStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft | { conflict: string }> {
  const parsed = catalogBatchPayloadSchema.parse(ctx.payload)
  const excluded = new Set(parsed.excludedIds ?? [])
  const newIngredients = parsed.newIngredients.filter((item) => !excluded.has(item.id))
  const newMenus = parsed.newMenus.filter((item) => !excluded.has(item.id))
  const updates = parsed.updates.filter((item) => !excluded.has(item.id))
  const archives = parsed.archives.filter((item) => !excluded.has(item.id))
  const deletes = parsed.deletes.filter((item) => !excluded.has(item.id))

  const stmts: BatchItem<'sqlite'>[] = []
  const ingredientIdMap = appendCreateStatements(ctx, stmts, newIngredients, newMenus, excluded)
  const updateRes = await appendBatchUpdateStatements(ctx, stmts, updates, ingredientIdMap)
  if ('conflict' in updateRes) return updateRes
  await appendBatchArchiveAndDeleteStatements(
    ctx,
    stmts,
    archives,
    deletes,
    updateRes.replacedRecipeMenuIds
  )
  return { statements: stmts, executedEntityType: 'workspace', executedEntityId: ctx.workspaceId }
}
