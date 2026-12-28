import { describe, expect, it } from 'vitest'
import { buildCatalogBatchArtifact } from '@/server/modules/chat/chat-catalog-batch'
import { convertRecipeUnit, matchCatalogProduct } from '@/server/modules/chat/chat-catalog-units'
import type { ChatStoreContext } from '@/server/modules/chat/chat-context'
import { shouldEnableChatWebSearch } from '@/server/modules/chat/chat-intent'
import type { CatalogBatchPayload } from '@/shared/catalog-batch-schemas'

function makeCtx(products: ChatStoreContext['products']): ChatStoreContext {
  return {
    workspaceName: 'Kopi Nadi',
    businessType: 'coffee_shop',
    businessTypeLabel: null,
    businessLabel: 'Kedai Kopi',
    roleName: 'Pemilik',
    permissions: ['products:read', 'products:manage', 'ai:approve_draft', 'ai:approve_critical'],
    products,
    topSellerIds: [],
    suppliers: [],
    supplierNames: [],
    roleNames: ['Pemilik'],
    customerCount: 0,
    expense7dIdr: 0,
    upcomingEvents: [],
    pendingProposals: [],
    activePromos: [],
    rejectedMenus: [],
    revenueTodayIdr: 0,
    revenue7dIdr: 0,
    hasOpenShift: true
  }
}

describe('chat catalog units & matching', () => {
  it('converts compatible units and rejects fractional gram-to-kg conversion', () => {
    expect(convertRecipeUnit(0.5, 'kg', 'gram')).toEqual({ ok: true, qty: 500 })
    expect(convertRecipeUnit(1000, 'ml', 'liter')).toEqual({ ok: true, qty: 1 })
    const badKg = convertRecipeUnit(15, 'gram', 'kg')
    expect(badKg.ok).toBe(false)
    const badCross = convertRecipeUnit(15, 'gram', 'ml')
    expect(badCross.ok).toBe(false)
  })

  it('distinguishes exact, normalized, and ambiguous product names', () => {
    const catalog = [
      { id: '1', name: 'Susu UHT', itemType: 'raw_material' as const },
      { id: '2', name: 'Susu Oat', itemType: 'raw_material' as const }
    ]
    expect(matchCatalogProduct('susu uht', catalog, 'raw_material').kind).toBe('exact')
    const amb = matchCatalogProduct('Susu', catalog, 'raw_material')
    expect(amb.kind).toBe('ambiguous')
    if (amb.kind === 'ambiguous') {
      expect(amb.candidates.map((c) => c.name)).toEqual(['Susu UHT', 'Susu Oat'])
    }
  })
})

describe('buildCatalogBatchArtifact', () => {
  it('deduplicates shared ingredients across 3 menus and keeps 15+ ingredients', () => {
    const ctx = makeCtx([
      {
        id: 'ing-es',
        sku: 'BHN-ES',
        name: 'Es Batu',
        category: 'Bahan Baku',
        itemType: 'raw_material',
        unit: 'gram',
        sellPriceIdr: 0,
        costPriceIdr: 10,
        stockQty: 5000,
        minStockThreshold: 500,
        catalogVersion: 1,
        hasRecipe: false
      }
    ])
    const extraIngredients = Array.from({ length: 14 }, (_, idx) => ({
      name: `Sirup Rasa ${idx + 1}`,
      unit: 'ml' as const,
      qty: 10,
      costPerUnitIdr: 100
    }))
    const res = buildCatalogBatchArtifact(
      {
        kind: 'catalog_batch',
        addMenus: [
          {
            name: 'Kopi Susu A',
            category: 'Minuman',
            sellPriceIdr: 22000,
            requiresKitchen: false,
            ingredients: [
              { name: 'Espresso', unit: 'ml', qty: 30, costPerUnitIdr: 150 },
              { name: 'Es Batu', unit: 'gram', qty: 100, costPerUnitIdr: 10 }
            ]
          },
          {
            name: 'Kopi Susu B',
            category: 'Minuman',
            sellPriceIdr: 24000,
            requiresKitchen: false,
            ingredients: [
              { name: 'Espresso', unit: 'ml', qty: 30, costPerUnitIdr: 150 },
              ...extraIngredients.slice(0, 7)
            ]
          },
          {
            name: 'Kopi Susu C',
            category: 'Minuman',
            sellPriceIdr: 25000,
            requiresKitchen: false,
            ingredients: [
              { name: 'Espresso', unit: 'ml', qty: 30, costPerUnitIdr: 150 },
              ...extraIngredients.slice(7)
            ]
          }
        ]
      },
      ctx
    )
    expect(res.proposal?.actionType).toBe('catalog_batch_apply')
    const payload = res.proposal?.proposedPayload as CatalogBatchPayload
    expect(payload.newMenus).toHaveLength(3)
    expect(payload.newIngredients).toHaveLength(15)
    expect(payload.summary.reusedIngredients).toBe(1)
  })
})

describe('buildCatalogBatchArtifact guardrails & web search', () => {
  it('keeps valid operations when one row violates price or stock guardrails', () => {
    const ctx = makeCtx([
      {
        id: 'p-latte',
        sku: 'MENU-LATTE',
        name: 'Latte',
        category: 'Minuman',
        itemType: 'finished_good',
        unit: 'porsi',
        sellPriceIdr: 20000,
        costPriceIdr: 8000,
        stockQty: 10,
        minStockThreshold: 2,
        catalogVersion: 2,
        hasRecipe: false
      },
      {
        id: 'p-teh',
        sku: 'MENU-TEH',
        name: 'Teh Tawar',
        category: 'Minuman',
        itemType: 'finished_good',
        unit: 'porsi',
        sellPriceIdr: 5000,
        costPriceIdr: 1000,
        stockQty: 5,
        minStockThreshold: 2,
        catalogVersion: 1,
        hasRecipe: false
      }
    ])
    const res = buildCatalogBatchArtifact(
      {
        kind: 'catalog_batch',
        updates: [
          { productName: 'Latte', newSellPriceIdr: 22000 },
          { productName: 'Teh Tawar', newSellPriceIdr: 50000 }
        ],
        deletes: [{ productName: 'Teh Tawar' }]
      },
      ctx
    )
    const payload = res.proposal?.proposedPayload as CatalogBatchPayload
    expect(payload.updates).toHaveLength(1)
    expect(payload.deletes).toHaveLength(1)
    expect(payload.issues).toHaveLength(1)
    expect(payload.issues[0]?.itemName).toBe('Teh Tawar')
  })

  it('strips no-op diffs and blocks direct stock delta on recipe-backed menus', () => {
    const ctx = makeCtx([
      {
        id: 'p-croissant',
        sku: 'MENU-CROISSANT',
        name: 'Butter Croissant',
        category: 'Pastry',
        itemType: 'finished_good',
        unit: 'porsi',
        sellPriceIdr: 20000,
        costPriceIdr: 8000,
        stockQty: 0,
        minStockThreshold: 5,
        catalogVersion: 2,
        hasRecipe: true
      }
    ])
    const noOp = buildCatalogBatchArtifact(
      {
        kind: 'catalog_batch',
        updates: [
          {
            productName: 'Butter Croissant',
            newName: 'Butter Croissant',
            newCategory: 'Pastry',
            newSellPriceIdr: 20000,
            qtyDelta: 0,
            newMinStockThreshold: 5
          }
        ]
      },
      ctx
    )
    expect(noOp.proposal).toBeUndefined()
    expect(noOp.replyOverride).toContain('Tidak ada perubahan')

    const recipeStock = buildCatalogBatchArtifact(
      {
        kind: 'catalog_batch',
        updates: [{ productName: 'Butter Croissant', qtyDelta: 10 }]
      },
      ctx
    )
    expect(recipeStock.proposal).toBeUndefined()
    expect(recipeStock.replyOverride).toContain('bahan resep')
  })

  it('does not enable web search for plain menu creation without supplier keywords', () => {
    expect(shouldEnableChatWebSearch('Tambahkan 3 menu kopi baru beserta bahannya')).toBe(false)
    expect(shouldEnableChatWebSearch('Carikan pemasok susu oat murah')).toBe(true)
  })
})
