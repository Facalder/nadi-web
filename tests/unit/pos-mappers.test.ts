import { describe, expect, it } from 'vitest'
import { buildCheckoutPlan, computePromoDiscount } from '@/server/modules/pos/pos-checkout-plan'

describe('POS checkout calculation & promo discount', () => {
  it('menghitung diskon persentase dan pemotongan stok bahan baku', () => {
    const now = new Date('2026-12-22T12:00:00.000Z')
    const discount = computePromoDiscount({
      subtotalIdr: 50000,
      promo: {
        promoType: 'percentage',
        discountValue: 10,
        minPurchaseIdr: 20000,
        startsAt: new Date('2026-12-01T00:00:00.000Z'),
        endsAt: new Date('2026-12-31T23:59:59.000Z'),
        isActive: true
      },
      requiredItems: [{ productId: 'p1', requiredQty: 1 }],
      cartQtyMap: new Map([['p1', 2]]),
      now
    })
    expect(discount).toBe(5000)

    const plan = buildCheckoutPlan({
      ctx: {
        timezone: 'Asia/Jakarta',
        products: [
          {
            id: 'p1',
            name: 'Es Kopi Susu',
            itemType: 'finished_good',
            requiresKitchen: true,
            sellPriceIdr: 25000,
            costPriceIdr: 9000,
            unit: 'pcs',
            stockQty: 10,
            minStockThreshold: 5,
            isActive: true,
            archivedAt: null
          }
        ],
        ingredients: [
          {
            productId: 'p1',
            ingredientId: 'ing1',
            qtyRequired: 150,
            ingredientName: 'Susu',
            ingredientUnit: 'ml',
            ingredientStockQty: 400,
            ingredientMinStock: 100
          }
        ],
        promo: null,
        promoItems: [],
        customerExists: false,
        customerName: null,
        optionGroups: [],
        taxRateBps: 0,
        serviceRateBps: 0
      },
      lines: [{ productId: 'p1', qty: 2 }],
      orderType: 'dine_in',
      amountPaidIdr: 60000,
      now
    })

    expect(plan.totalIdr).toBe(50000)
    expect(plan.requiresKitchen).toBe(true)
    expect(plan.stockDeductions[0]).toEqual({
      productId: 'ing1',
      qtyDelta: -300,
      qtyAfter: 100,
      movementType: 'pos_recipe_sale',
      isLow: true
    })
  })
})
