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
      continue
    }
    const p = match.product
    if (upd.newSellPriceIdr !== undefined) {
      if (upd.newSellPriceIdr < p.costPriceIdr) {
        state.issues.push({ itemName: p.name, reason: 'Harga jual baru di bawah harga modal' })
        continue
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
        continue
      }
    }
    if (upd.qtyDelta !== undefined && p.stockQty + upd.qtyDelta < 0) {
      state.issues.push({ itemName: p.name, reason: 'Stok tidak boleh menjadi negatif' })
      continue
    }
    const replaceIngredients = upd.replaceIngredients
      ?.map((line) => resolveIngredient(state, line))
      .filter((x): x is NonNullable<typeof x> => x !== null)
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
      after: {
        ...(upd.newName ? { name: cleanText(upd.newName, 100) } : {}),
        ...(upd.newCategory ? { category: cleanText(upd.newCategory, 60) } : {}),
        ...(upd.newSellPriceIdr !== undefined ? { sellPriceIdr: upd.newSellPriceIdr } : {}),
        ...(upd.qtyDelta !== undefined ? { qtyDelta: upd.qtyDelta } : {}),
        ...(upd.newMinStockThreshold !== undefined
          ? { minStockThreshold: upd.newMinStockThreshold }
          : {})
      },
      ...(replaceIngredients && replaceIngredients.length > 0 ? { replaceIngredients } : {})
    })
    count += 1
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
