import 'server-only'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import type { CatalogBatchPayload } from '@/shared/catalog-batch-schemas'
import { hasPermission } from '@/shared/permissions'
import {
  planBatchUpdatesAndRemovals,
  type BatchAction,
  type BatchPlannerState
} from './chat-catalog-batch-ops'
import {
  convertRecipeUnit,
  makeUniqueSku,
  matchCatalogProduct,
  normalizeCatalogName
} from './chat-catalog-units'
import type { ChatStoreContext } from './chat-context'

type Product = ChatStoreContext['products'][number]

const MAX_NEW_INGREDIENTS = 30
const MAX_NEW_MENUS = 10
const MAX_RECIPE_LINES = 60
const cleanText = (value: string, max: number) => redactFreeTextPii(value).trim().slice(0, max)

function resolveIngredientForRecipe(
  state: BatchPlannerState,
  line: { name: string; unit: Product['unit']; qty: number; costPerUnitIdr?: number }
): CatalogBatchPayload['newMenus'][number]['ingredients'][number] | null {
  const name = cleanText(line.name, 100)
  const normKey = normalizeCatalogName(name)
  const planned = state.newIngredientsByKey.get(normKey)
  if (planned) {
    const conv = convertRecipeUnit(line.qty, line.unit, planned.unit)
    if (!conv.ok) {
      state.issues.push({ itemName: name, reason: conv.reason })
      return null
    }
    return {
      ingredientId: planned.id,
      ingredientSku: planned.sku,
      ingredientName: planned.name,
      unit: planned.unit,
      qtyRequired: conv.qty,
      isNewIngredient: true,
      costPerUnitIdr: planned.costPriceIdr
    }
  }
  const match = matchCatalogProduct(name, state.ctx.products, 'raw_material')
  if (match.kind === 'ambiguous') {
    state.issues.push({
      itemName: name,
      reason: 'Nama bahan mirip dengan bahan yang sudah ada; pilih yang dimaksud',
      candidates: match.candidates.map((c) => c.name)
    })
    return null
  }
  if (match.kind === 'exact') {
    const conv = convertRecipeUnit(line.qty, line.unit, match.product.unit)
    if (!conv.ok) {
      state.issues.push({ itemName: match.product.name, reason: conv.reason })
      return null
    }
    state.reusedIngredientIds.add(match.product.id)
    return {
      ingredientId: match.product.id,
      ingredientSku: match.product.sku ?? makeUniqueSku('BHN', match.product.name, state.skus),
      ingredientName: match.product.name,
      unit: match.product.unit,
      qtyRequired: conv.qty,
      isNewIngredient: false,
      costPerUnitIdr: match.product.costPriceIdr
    }
  }
  if (state.newIngredientsByKey.size >= MAX_NEW_INGREDIENTS) {
    state.issues.push({ itemName: name, reason: 'Melebihi batas 30 bahan baru dalam satu saran' })
    return null
  }
  const conv = convertRecipeUnit(line.qty, line.unit, line.unit)
  if (!conv.ok) {
    state.issues.push({ itemName: name, reason: conv.reason })
    return null
  }
  const created: CatalogBatchPayload['newIngredients'][number] = {
    id: crypto.randomUUID(),
    sku: makeUniqueSku('BHN', name, state.skus),
    name,
    unit: line.unit,
    costPriceIdr: line.costPerUnitIdr ?? 0,
    stockQty: 0,
    minStockThreshold: 5
  }
  state.newIngredientsByKey.set(normKey, created)
  return {
    ingredientId: created.id,
    ingredientSku: created.sku,
    ingredientName: created.name,
    unit: created.unit,
    qtyRequired: conv.qty,
    isNewIngredient: true,
    costPerUnitIdr: created.costPriceIdr
  }
}

function planNewIngredients(state: BatchPlannerState, action: BatchAction) {
  for (const ing of (action.addIngredients ?? []).slice(0, MAX_NEW_INGREDIENTS)) {
    const name = cleanText(ing.name, 100)
    const normKey = normalizeCatalogName(name)
    if (state.newIngredientsByKey.has(normKey)) continue
    const match = matchCatalogProduct(name, state.ctx.products, 'raw_material')
    if (match.kind === 'exact') {
      state.reusedIngredientIds.add(match.product.id)
      continue
    }
    if (match.kind === 'ambiguous') {
      state.issues.push({
        itemName: name,
        reason: 'Nama bahan mirip dengan bahan yang sudah ada',
        candidates: match.candidates.map((c) => c.name)
      })
      continue
    }
    if (state.newIngredientsByKey.size >= MAX_NEW_INGREDIENTS) break
    state.newIngredientsByKey.set(normKey, {
      id: crypto.randomUUID(),
      sku: makeUniqueSku('BHN', name, state.skus),
      name,
      unit: ing.unit,
      costPriceIdr: ing.costPriceIdr ?? 0,
      stockQty: ing.stockQty ?? 0,
      minStockThreshold: ing.minStockThreshold ?? 5
    })
  }
}

function planNewMenus(state: BatchPlannerState, action: BatchAction) {
  for (const menu of (action.addMenus ?? []).slice(0, MAX_NEW_MENUS)) {
    const name = cleanText(menu.name, 100)
    const match = matchCatalogProduct(name, state.ctx.products, 'finished_good')
    if (match.kind === 'exact' && match.product.hasRecipe) {
      state.issues.push({ itemName: match.product.name, reason: 'Menu dan resepnya sudah ada' })
      continue
    }
    const ingredients: CatalogBatchPayload['newMenus'][number]['ingredients'] = []
    for (const line of menu.ingredients) {
      if (state.recipeLineCount >= MAX_RECIPE_LINES) {
        state.issues.push({ itemName: line.name, reason: 'Melebihi batas 60 baris resep' })
        break
      }
      const resolved = resolveIngredientForRecipe(state, line)
      if (resolved) {
        ingredients.push(resolved)
        state.recipeLineCount += 1
      }
    }
    const costPriceIdr = ingredients.reduce(
      (sum, item) => sum + item.costPerUnitIdr * item.qtyRequired,
      0
    )
    const existing = match.kind === 'exact' ? match.product : null
    state.newMenus.push({
      id: crypto.randomUUID(),
      sku: makeUniqueSku('MENU', existing?.name ?? name, state.skus),
      name: existing?.name ?? name,
      category: cleanText(existing?.category ?? menu.category, 60),
      sellPriceIdr: existing?.sellPriceIdr ?? menu.sellPriceIdr,
      costPriceIdr,
      requiresKitchen: menu.requiresKitchen,
      ...(existing ? { completeRecipeForId: existing.id } : {}),
      ingredients
    })
  }
}

export function buildCatalogBatchArtifact(
  action: BatchAction,
  ctx: ChatStoreContext
): {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
  replyOverride?: string
} {
  if (
    !hasPermission(ctx.permissions, 'products:manage') ||
    !hasPermission(ctx.permissions, 'ai:approve_draft')
  ) {
    return { extraNote: 'Jabatanmu belum memiliki izin menyiapkan perubahan katalog massal.' }
  }
  const state: BatchPlannerState = {
    ctx,
    skus: new Set(ctx.products.map((p) => p.sku).filter((s): s is string => Boolean(s))),
    newIngredientsByKey: new Map(),
    reusedIngredientIds: new Set(),
    newMenus: [],
    updates: [],
    archives: [],
    deletes: [],
    issues: [],
    recipeLineCount: 0
  }
  planNewIngredients(state, action)
  planNewMenus(state, action)
  planBatchUpdatesAndRemovals(state, action, resolveIngredientForRecipe)

  const newIngredients = [...state.newIngredientsByKey.values()]
  const totalOps =
    state.newMenus.length +
    newIngredients.length +
    state.updates.length +
    state.archives.length +
    state.deletes.length
  if (totalOps === 0) {
    const reasons = state.issues
      .slice(0, 5)
      .map(
        (i) => `- ${i.itemName}: ${i.reason}${i.candidates ? ` (${i.candidates.join(', ')})` : ''}`
      )
      .join('\n')
    return {
      replyOverride: reasons
        ? `Belum ada perubahan yang bisa diajukan karena perlu klarifikasi:\n${reasons}`
        : 'Tidak ada perubahan katalog yang perlu diajukan.'
    }
  }

  const summary = {
    newMenus: state.newMenus.length,
    newIngredients: newIngredients.length,
    reusedIngredients: state.reusedIngredientIds.size,
    updates: state.updates.length,
    archives: state.archives.length,
    deletes: state.deletes.length
  }
  const parts = [
    summary.newMenus > 0 ? `${summary.newMenus} menu baru` : '',
    summary.newIngredients > 0 ? `${summary.newIngredients} bahan baru` : '',
    summary.reusedIngredients > 0 ? `${summary.reusedIngredients} bahan dipakai lagi` : '',
    summary.updates > 0 ? `${summary.updates} diubah` : '',
    summary.archives > 0 ? `${summary.archives} diarsipkan` : '',
    summary.deletes > 0 ? `${summary.deletes} dihapus` : ''
  ].filter(Boolean)

  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      actionType: 'catalog_batch_apply',
      dedupeKey: `chat:catalog_batch:${crypto.randomUUID().slice(0, 12)}`,
      title: `Perubahan katalog: ${parts.join(', ')}`.slice(0, 120),
      rationaleSummary:
        state.issues.length > 0
          ? `${parts.join(', ')}. ${state.issues.length} item dilewati atau perlu diperiksa.`
          : `Semua perubahan (${parts.join(', ')}) dijalankan sekaligus secara atomik setelah kamu setujui.`,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      proposedPayload: {
        summary,
        newIngredients,
        newMenus: state.newMenus,
        updates: state.updates,
        archives: state.archives,
        deletes: state.deletes,
        issues: state.issues
      },
      targetEntityType: 'workspace',
      targetEntityId: null,
      expectedTargetVersion: null
    }
  }
}
