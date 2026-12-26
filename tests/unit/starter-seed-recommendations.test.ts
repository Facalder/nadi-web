import { describe, expect, it } from 'vitest'
import { BUSINESS_TYPES } from '@/shared/enums'
import { STARTER_BUNDLES } from '@/shared/starter-bundles'
import { starterDataSeedPayloadSchema } from '@/shared/starter-seed-schemas'

describe('starter bundles and schemas', () => {
  it.each(BUSINESS_TYPES)('validates starter bundle for %s', (businessType) => {
    const bundle = STARTER_BUNDLES[businessType]
    const parsed = starterDataSeedPayloadSchema.safeParse({
      businessLabel: businessType,
      products: [...bundle.products],
      recipes: [...bundle.recipes],
      suppliers: [...bundle.suppliers]
    })
    expect(parsed.success).toBe(true)

    const finishedSkus = new Set(
      bundle.products.filter((p) => p.itemType === 'finished_good').map((p) => p.sku)
    )
    const materialSkus = new Set(
      bundle.products.filter((p) => p.itemType === 'raw_material').map((p) => p.sku)
    )
    expect(finishedSkus.size).toBeGreaterThan(0)
    expect(materialSkus.size).toBeGreaterThan(0)
    expect(bundle.suppliers.length).toBeGreaterThan(0)
    for (const recipe of bundle.recipes) {
      expect(finishedSkus.has(recipe.productSku)).toBe(true)
      expect(materialSkus.has(recipe.ingredientSku)).toBe(true)
    }
  })

  it('rejects empty starter seed payload and invalid prices', () => {
    expect(
      starterDataSeedPayloadSchema.safeParse({
        businessLabel: 'Kedai Kopi',
        products: [],
        recipes: [],
        suppliers: []
      }).success
    ).toBe(false)

    expect(
      starterDataSeedPayloadSchema.safeParse({
        businessLabel: 'Kedai Kopi',
        products: [
          {
            sku: 'KOPI-01',
            name: 'Kopi Susu',
            category: 'Minuman',
            itemType: 'finished_good',
            unit: 'pcs',
            requiresKitchen: true,
            sellPriceIdr: -5000,
            costPriceIdr: 5000,
            stockQty: 10,
            minStockThreshold: 2
          }
        ],
        recipes: [],
        suppliers: []
      }).success
    ).toBe(false)
  })
})
