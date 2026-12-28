import 'server-only'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { CatalogBatchPayload } from '@/shared/catalog-batch-schemas'
import type { ParsedChatAction } from './chat-action-schema'
import type { ChatStoreContext } from './chat-context'
import { matchCatalogProduct } from './chat-catalog-units'

export type BatchAction = Extract<ParsedChatAction, { kind: 'catalog_batch' }>
type Product = ChatStoreContext['products'][number]
type RecipeLine = CatalogBatchPayload['newMenus'][number]['ingredients'][number]

export type BatchPlannerState = {
  ctx: ChatStoreContext
  skus: Set<string>
  newIngredientsByKey: Map<string, CatalogBatchPayload['newIngredients'][number]>
  reusedIngredientIds: Set<string>
  newMenus: CatalogBatchPayload['newMenus']
  updates: CatalogBatchPayload['updates']
  archives: CatalogBatchPayload['archives']
  deletes: CatalogBatchPayload['deletes']
  issues: CatalogBatchPayload['issues']
  recipeLineCount: number
}

const MAX_MUTATIONS = 30
const MAX_PRICE_DELTA_PERCENT = 20
const cleanText = (value: string, max: number) => redactFreeTextPii(value).trim().slice(0, max)

function planOneBatchUpdate(
  state: BatchPlannerState,
  upd: NonNullable<BatchAction['updates']>[number],
  resolveIngredient: (
    state: BatchPlannerState,
    line: { name: string; unit: Product['unit']; qty: number; costPerUnitIdr?: number }
  ) => RecipeLine | null
): boolean {
  const match = matchCatalogProduct(upd.productName, state.ctx.products)
  if (match.kind !== 'exact') {
    state.issues.push({
      itemName: upd.productName,
      reason:
        match.kind === 'ambiguous'
          ? 'Nama merujuk lebih dari satu barang; sebutkan nama lengkapnya'
          : 'Menu atau bahan tidak ditemukan',
      ...(match.kind === 'ambiguous' ? { candidates: match.candidates.map((c) => c.name) } : {})
    })
    return false
  }
  const p = match.product
  if (upd.newSellPriceIdr !== undefined) {
    if (upd.newSellPriceIdr < p.costPriceIdr) {
      state.issues.push({ itemName: p.name, reason: 'Harga jual baru di bawah harga modal' })
      return false
    }
    const pct =
      p.sellPriceIdr > 0
        ? Math.abs((upd.newSellPriceIdr - p.sellPriceIdr) / p.sellPriceIdr) * 100
        : 0
    if (pct > MAX_PRICE_DELTA_PERCENT) {
      state.issues.push({
        itemName: p.name,
        reason: `Perubahan harga melebihi batas ${MAX_PRICE_DELTA_PERCENT}%`
      })
      return false
    }
  }
  const nextName = upd.newName ? cleanText(upd.newName, 100) : undefined
  const nextCategory = upd.newCategory ? cleanText(upd.newCategory, 60) : undefined
  if (upd.qtyDelta !== undefined && upd.qtyDelta !== 0 && p.hasRecipe) {
    state.issues.push({
      itemName: p.name,
      reason: 'Stok menu mengikuti stok bahan resep; ubah stok bahan bakunya langsung'
    })
    return false
  }
  if (upd.qtyDelta !== undefined && upd.qtyDelta !== 0 && p.stockQty + upd.qtyDelta < 0) {
    state.issues.push({ itemName: p.name, reason: 'Stok tidak boleh menjadi negatif' })
    return false
  }
  const replaceIngredients = upd.replaceIngredients
    ?.map((line) => resolveIngredient(state, line))
    .filter((x): x is NonNullable<typeof x> => x !== null)
  const after: CatalogBatchPayload['updates'][number]['after'] = {
    ...(nextName && nextName !== p.name ? { name: nextName } : {}),
    ...(nextCategory && nextCategory !== p.category ? { category: nextCategory } : {}),
    ...(upd.newSellPriceIdr !== undefined && upd.newSellPriceIdr !== p.sellPriceIdr
      ? { sellPriceIdr: upd.newSellPriceIdr }
      : {}),
    ...(upd.qtyDelta !== undefined && upd.qtyDelta !== 0 ? { qtyDelta: upd.qtyDelta } : {}),
    ...(upd.newMinStockThreshold !== undefined && upd.newMinStockThreshold !== p.minStockThreshold
      ? { minStockThreshold: upd.newMinStockThreshold }
      : {})
  }
  const hasRecipeUpdate = Boolean(replaceIngredients && replaceIngredients.length > 0)
  if (Object.keys(after).length === 0 && !hasRecipeUpdate) {
    state.issues.push({
      itemName: p.name,
      reason: 'Tidak ada perubahan yang berbeda dari data saat ini'
    })
    return false
  }
  state.updates.push({
    id: crypto.randomUUID(),
    productId: p.id,
    name: p.name,
    catalogVersion: p.catalogVersion,
    before: {
      name: p.name,
      category: p.category,
      sellPriceIdr: p.sellPriceIdr,
      stockQty: p.stockQty,
      minStockThreshold: p.minStockThreshold
    },
    after,
    ...(hasRecipeUpdate ? { replaceIngredients } : {})
  })
  return true
}

export function planBatchUpdatesAndRemovals(
  state: BatchPlannerState,
  action: BatchAction,
  resolveIngredient: (
    state: BatchPlannerState,
    line: { name: string; unit: Product['unit']; qty: number; costPerUnitIdr?: number }
  ) => RecipeLine | null
) {
  let count = 0
  for (const upd of action.updates ?? []) {
    if (count >= MAX_MUTATIONS) break
    if (planOneBatchUpdate(state, upd, resolveIngredient)) count += 1
  }

  for (const arch of action.archives ?? []) {
    if (count >= MAX_MUTATIONS) break
    const match = matchCatalogProduct(arch.productName, state.ctx.products)
    if (match.kind !== 'exact') {
      state.issues.push({
        itemName: arch.productName,
        reason: match.kind === 'ambiguous' ? 'Nama ambigu untuk arsip' : 'Barang tidak ditemukan',
        ...(match.kind === 'ambiguous' ? { candidates: match.candidates.map((c) => c.name) } : {})
      })
      continue
    }
    state.archives.push({
      id: crypto.randomUUID(),
      productId: match.product.id,
      name: match.product.name,
      archive: arch.archive
    })
    count += 1
  }

  for (const del of action.deletes ?? []) {
    if (count >= MAX_MUTATIONS) break
    const match = matchCatalogProduct(del.productName, state.ctx.products)
    if (match.kind !== 'exact') {
      state.issues.push({
        itemName: del.productName,
        reason:
          match.kind === 'ambiguous'
            ? 'Nama ambigu untuk hapus; pilih nama persisnya'
            : 'Barang tidak ditemukan',
        ...(match.kind === 'ambiguous' ? { candidates: match.candidates.map((c) => c.name) } : {})
      })
      continue
    }
    state.deletes.push({
      id: crypto.randomUUID(),
      productId: match.product.id,
      name: match.product.name,
      sku: match.product.sku
    })
    count += 1
  }
}
