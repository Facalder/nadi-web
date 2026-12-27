import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, isNull } from 'drizzle-orm'
import { BadRequestError } from '@/server/api/errors'
import { buildInsertStatements, inIds } from '@/server/db/bulk-statements'
import { buildEnsureCategoryStatements } from '@/server/db/product-category-helpers'
import { productIngredients, products, stockMovements, trash } from '@/server/db/schema'
import type { CatalogBatchPayload } from '@/shared/catalog-batch-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import type { BuildExecutionContext } from './hitl-execution-ops'

const MAX_PRICE_DELTA_PERCENT = 20

function resolveValidatedUpdateStock(
  upd: CatalogBatchPayload['updates'][number],
  live: { sellPriceIdr: number; costPriceIdr: number; stockQty: number }
): number {
  if (upd.after.sellPriceIdr !== undefined) {
    if (upd.after.sellPriceIdr < live.costPriceIdr) {
      throw new BadRequestError(`Harga jual "${upd.name}" tidak boleh di bawah modal`)
    }
    const pct =
      live.sellPriceIdr > 0
        ? Math.abs((upd.after.sellPriceIdr - live.sellPriceIdr) / live.sellPriceIdr) * 100
        : 0
    if (pct > MAX_PRICE_DELTA_PERCENT) {
      throw new BadRequestError(
        `Perubahan harga "${upd.name}" melebihi batas ${MAX_PRICE_DELTA_PERCENT}%`
      )
    }
  }
  const nextStock =
    upd.after.qtyDelta !== undefined ? live.stockQty + upd.after.qtyDelta : live.stockQty
  if (nextStock < 0) {
    throw new BadRequestError(`Stok "${upd.name}" tidak boleh menjadi negatif`)
  }
  return nextStock
}

export async function appendBatchUpdateStatements(
  ctx: BuildExecutionContext,
  stmts: BatchItem<'sqlite'>[],
  updates: CatalogBatchPayload['updates'],
  ingredientIdMap: Map<string, string>
): Promise<{ conflict: string } | { replacedRecipeMenuIds: Set<string> }> {
  const replacedRecipeMenuIds = new Set<string>()
  if (updates.length === 0) return { replacedRecipeMenuIds }
  const liveRows = await ctx.db
    .select({
      id: products.id,
      itemType: products.itemType,
      sellPriceIdr: products.sellPriceIdr,
      costPriceIdr: products.costPriceIdr,
      stockQty: products.stockQty,
      catalogVersion: products.catalogVersion
    })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, ctx.workspaceId),
        isNull(products.deletedAt),
        inIds(
          products.id,
          updates.map((u) => u.productId)
        )
      )
    )
  const liveById = new Map(liveRows.map((row) => [row.id, row]))

  for (const upd of updates) {
    const live = liveById.get(upd.productId)
    if (!live) return { conflict: `Menu atau bahan "${upd.name}" sudah tidak ditemukan` }
    if (live.catalogVersion !== upd.catalogVersion) {
      return { conflict: `Data "${upd.name}" berubah sebelum saran disetujui` }
    }
    const nextStock = resolveValidatedUpdateStock(upd, live)
    if (upd.after.category) {
      stmts.push(
        ...buildEnsureCategoryStatements(
          ctx.db,
          ctx.workspaceId,
          [{ name: upd.after.category, itemType: live.itemType }],
          ctx.now
        )
      )
    }
    stmts.push(
      ctx.db
        .update(products)
        .set({
          ...(upd.after.name ? { name: upd.after.name } : {}),
          ...(upd.after.category ? { category: upd.after.category } : {}),
          ...(upd.after.sellPriceIdr !== undefined ? { sellPriceIdr: upd.after.sellPriceIdr } : {}),
          ...(upd.after.qtyDelta !== undefined ? { stockQty: nextStock } : {}),
          ...(upd.after.minStockThreshold !== undefined
            ? { minStockThreshold: upd.after.minStockThreshold }
            : {}),
          catalogVersion: live.catalogVersion + 1,
          updatedAt: ctx.now
        })
        .where(and(eq(products.workspaceId, ctx.workspaceId), eq(products.id, live.id)))
    )
    if (upd.after.qtyDelta) {
      stmts.push(
        ctx.db.insert(stockMovements).values({
          workspaceId: ctx.workspaceId,
          productId: live.id,
          movementType: 'ai_approved_adjustment',
          qtyDelta: upd.after.qtyDelta,
          qtyAfter: nextStock,
          referenceType: 'ai_action_proposal',
          referenceId: ctx.proposal.id,
          actorId: ctx.actorId,
          createdAt: ctx.now
        })
      )
    }
    if (upd.replaceIngredients && upd.replaceIngredients.length > 0) {
      replacedRecipeMenuIds.add(live.id)
      stmts.push(
        ctx.db
          .update(productIngredients)
          .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
          .where(
            and(
              eq(productIngredients.workspaceId, ctx.workspaceId),
              eq(productIngredients.productId, live.id),
              isNull(productIngredients.deletedAt)
            )
          )
      )
      for (const line of upd.replaceIngredients) {
        const resolvedIngId = line.isNewIngredient
          ? ingredientIdMap.get(line.ingredientId)
          : line.ingredientId
        if (!resolvedIngId) continue
        stmts.push(
          ctx.db.insert(productIngredients).values({
            workspaceId: ctx.workspaceId,
            productId: live.id,
            ingredientId: resolvedIngId,
            qtyRequired: line.qtyRequired,
            createdAt: ctx.now,
            updatedAt: ctx.now
          })
        )
      }
    }
  }
  return { replacedRecipeMenuIds }
}

export async function appendBatchArchiveAndDeleteStatements(
  ctx: BuildExecutionContext,
  stmts: BatchItem<'sqlite'>[],
  archives: CatalogBatchPayload['archives'],
  deletes: CatalogBatchPayload['deletes'],
  replacedRecipeMenuIds: Set<string>
): Promise<void> {
  for (const arch of archives) {
    stmts.push(
      ctx.db
        .update(products)
        .set({
          archivedAt: arch.archive ? ctx.now : null,
          archivedBy: arch.archive ? ctx.actorId : null,
          updatedAt: ctx.now
        })
        .where(and(eq(products.workspaceId, ctx.workspaceId), eq(products.id, arch.productId)))
    )
  }
  if (deletes.length === 0) return

  const deleteIds = deletes.map((d) => d.productId)
  const deleteIdSet = new Set(deleteIds)
  const activeUsages = await ctx.db
    .select({
      productId: productIngredients.productId,
      ingredientId: productIngredients.ingredientId
    })
    .from(productIngredients)
    .where(
      and(
        eq(productIngredients.workspaceId, ctx.workspaceId),
        isNull(productIngredients.deletedAt),
        inIds(productIngredients.ingredientId, deleteIds)
      )
    )
  const blocked = activeUsages.find(
    (usage) => !deleteIdSet.has(usage.productId) && !replacedRecipeMenuIds.has(usage.productId)
  )
  if (blocked) {
    const targetName = deletes.find((d) => d.productId === blocked.ingredientId)?.name ?? 'Bahan'
    throw new BadRequestError(
      `"${targetName}" masih dipakai oleh resep menu aktif. Hapus atau ubah resep menunya dulu.`
    )
  }
  const purgeAfter = new Date(ctx.now.getTime() + APP_CONSTANTS.TRASH_RETENTION_DAYS * 86_400_000)
  stmts.push(
    ctx.db
      .update(products)
      .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
      .where(
        and(
          eq(products.workspaceId, ctx.workspaceId),
          isNull(products.deletedAt),
          inIds(products.id, deleteIds)
        )
      ),
    ...buildInsertStatements(
      ctx.db,
      trash,
      deletes.map((d) => ({
        workspaceId: ctx.workspaceId,
        entityType: 'product',
        entityId: d.productId,
        displayName: d.name,
        snapshotJson: JSON.stringify({ id: d.productId, name: d.name, sku: d.sku ?? null }),
        deletedBy: ctx.actorId,
        deletedAt: ctx.now,
        purgeAfter
      }))
    )
  )
}
