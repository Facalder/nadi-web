import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { eq } from 'drizzle-orm'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import {
  buildEnsureCategoryStatements,
  loadCategoryNameResolver,
  type CategoryNameResolver
} from '@/server/db/product-category-helpers'
import {
  productIngredients,
  products,
  stockMovements,
  suppliers,
  workspaceAiPolicies
} from '@/server/db/schema'
import { hasPermission } from '@/shared/permissions'
import {
  starterDataSeedPayloadSchema,
  type StarterDataSeedPayload
} from '@/shared/starter-seed-schemas'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'
import { findExistingCatalogIdentifiers } from './hitl-execution-queries'
import { redactFreeTextPii } from './hitl-pii-redactor'

type ExistingCatalog = Awaited<ReturnType<typeof findExistingCatalogIdentifiers>>

function claimSku(sku: string, taken: Set<string>): string {
  let candidate = sku
  for (let suffix = 2; taken.has(candidate); suffix += 1) {
    candidate = `${sku.slice(0, 32 - String(suffix).length - 1)}-${suffix}`
  }
  taken.add(candidate)
  return candidate
}

function prepareStarterSeedData(
  data: StarterDataSeedPayload,
  existing: ExistingCatalog,
  resolveCategory: CategoryNameResolver
) {
  const existingSuppliers = new Set(existing.supplierNames.map((n) => n.trim().toLowerCase()))
  const takenSkus = new Set(
    existing.products.map((p) => p.sku?.trim().toUpperCase()).filter((s): s is string => Boolean(s))
  )
  const byName = new Map(existing.products.map((p) => [p.name.trim().toLowerCase(), p]))
  const skuToId = new Map<string, string>()
  for (const row of existing.products) {
    if (row.itemType === 'raw_material' && row.sku) {
      skuToId.set(row.sku.trim().toUpperCase(), row.id)
    }
  }

  const seenNames = new Set<string>()
  const recipeSkus = new Set<string>()
  const newProducts: Array<StarterDataSeedPayload['products'][number] & { id: string }> = []
  for (const item of data.products) {
    const payloadSku = item.sku.toUpperCase()
    const name = redactFreeTextPii(item.name).slice(0, 100)
    const nameKey = name.toLowerCase()
    const known = byName.get(nameKey)
    if (known) {
      const completing =
        item.completeRecipe === true && known.itemType === 'finished_good' && !known.hasRecipe
      if (known.itemType === 'raw_material' || completing) skuToId.set(payloadSku, known.id)
      if (completing) recipeSkus.add(payloadSku)
      continue
    }
    if (seenNames.has(nameKey)) continue
    seenNames.add(nameKey)
    const id = crypto.randomUUID()
    skuToId.set(payloadSku, id)
    if (item.itemType === 'finished_good') recipeSkus.add(payloadSku)
    newProducts.push({
      ...item,
      completeRecipe: undefined,
      id,
      name,
      sku: claimSku(payloadSku, takenSkus),
      category: resolveCategory(redactFreeTextPii(item.category).slice(0, 60), item.itemType),
      sellPriceIdr: item.itemType === 'raw_material' ? 0 : item.sellPriceIdr
    })
  }

  const seenPairs = new Set<string>()
  const newRecipes: Array<{ productId: string; ingredientId: string; qtyRequired: number }> = []
  for (const recipe of data.recipes) {
    if (!recipeSkus.has(recipe.productSku)) continue
    const productId = skuToId.get(recipe.productSku)
    const ingredientId = skuToId.get(recipe.ingredientSku)
    const pairKey = `${productId}:${ingredientId}`
    if (!productId || !ingredientId || productId === ingredientId || seenPairs.has(pairKey)) {
      continue
    }
    seenPairs.add(pairKey)
    newRecipes.push({ productId, ingredientId, qtyRequired: recipe.qtyRequired })
  }

  const seenSuppliers = new Set<string>()
  const newSuppliers = data.suppliers
    .map((sup) => ({
      name: redactFreeTextPii(sup.name).slice(0, 100),
      contactName: sup.contactName ? sup.contactName.trim().slice(0, 80) : null,
      phone: sup.phone ? sup.phone.trim().slice(0, 30) : null,
      email: sup.email && sup.email.trim().length > 0 ? sup.email.trim().slice(0, 120) : null,
      leadTimeDays: sup.leadTimeDays,
      notes: sup.notes ? redactFreeTextPii(sup.notes).slice(0, 240) : null
    }))
    .filter((sup) => {
      const key = sup.name.toLowerCase()
      if (existingSuppliers.has(key) || seenSuppliers.has(key)) return false
      seenSuppliers.add(key)
      return true
    })

  return { newProducts, newRecipes, newSuppliers }
}

function assertStarterPermissions(ctx: BuildExecutionContext, data: StarterDataSeedPayload): void {
  if (!ctx.actorPermissions) return
  if (data.products.length > 0 && !hasPermission(ctx.actorPermissions, 'products:manage')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mengelola menu dan stok')
  }
  if (data.suppliers.length > 0 && !hasPermission(ctx.actorPermissions, 'suppliers:manage')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mengelola pemasok')
  }
}

function buildSeedBatchStatements(
  ctx: BuildExecutionContext,
  prepared: ReturnType<typeof prepareStarterSeedData>
): BatchItem<'sqlite'>[] {
  const { newProducts, newRecipes, newSuppliers } = prepared
  const statements: BatchItem<'sqlite'>[] = []
  if (newProducts.length > 0) {
    statements.push(
      ...buildEnsureCategoryStatements(
        ctx.db,
        ctx.workspaceId,
        newProducts.map((item) => ({ name: item.category, itemType: item.itemType })),
        ctx.now
      ),
      ...buildInsertStatements(
        ctx.db,
        products,
        newProducts.map((item) => ({
          ...item,
          workspaceId: ctx.workspaceId,
          isActive: true,
          createdAt: ctx.now,
          updatedAt: ctx.now
        }))
      )
    )
    const withStock = newProducts.filter((item) => item.stockQty > 0)
    if (withStock.length > 0) {
      statements.push(
        ...buildInsertStatements(
          ctx.db,
          stockMovements,
          withStock.map((item) => ({
            workspaceId: ctx.workspaceId,
            productId: item.id,
            movementType: 'ai_approved_adjustment' as const,
            qtyDelta: item.stockQty,
            qtyAfter: item.stockQty,
            referenceType: 'ai_starter_seed',
            referenceId: ctx.proposal.id,
            actorId: ctx.actorId,
            createdAt: ctx.now
          }))
        )
      )
    }
  }
  if (newRecipes.length > 0) {
    statements.push(
      ...buildInsertStatements(
        ctx.db,
        productIngredients,
        newRecipes.map((item) => ({
          workspaceId: ctx.workspaceId,
          productId: item.productId,
          ingredientId: item.ingredientId,
          qtyRequired: item.qtyRequired,
          createdAt: ctx.now,
          updatedAt: ctx.now
        }))
      )
    )
  }
  if (newSuppliers.length > 0) {
    statements.push(
      ...buildInsertStatements(
        ctx.db,
        suppliers,
        newSuppliers.map((sup) => ({
          workspaceId: ctx.workspaceId,
          name: sup.name,
          contactName: sup.contactName,
          phone: sup.phone,
          email: sup.email,
          leadTimeDays: sup.leadTimeDays,
          notes: sup.notes,
          createdAt: ctx.now,
          updatedAt: ctx.now
        }))
      )
    )
  }
  statements.push(
    ctx.db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: ctx.now, updatedAt: ctx.now })
      .where(eq(workspaceAiPolicies.workspaceId, ctx.workspaceId))
  )
  return statements
}

export async function buildStarterDataSeedStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> {
  const parsed = starterDataSeedPayloadSchema.safeParse(ctx.payload)
  if (!parsed.success) {
    throw new BadRequestError('Isi data awal pada saran tidak valid')
  }
  assertStarterPermissions(ctx, parsed.data)

  const [existing, resolveCategory] = await Promise.all([
    findExistingCatalogIdentifiers(ctx.db, ctx.workspaceId),
    loadCategoryNameResolver(ctx.db, ctx.workspaceId)
  ])
  const prepared = prepareStarterSeedData(parsed.data, existing, resolveCategory)
  const { newProducts, newRecipes, newSuppliers } = prepared
  if (newProducts.length + newRecipes.length + newSuppliers.length === 0) {
    throw new BadRequestError('Semua data contoh yang dipilih sudah ada di tokomu')
  }

  return {
    statements: buildSeedBatchStatements(ctx, prepared),
    executedEntityType: 'workspace',
    executedEntityId: ctx.workspaceId
  }
}
