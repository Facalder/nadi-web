import { describe, expect, it } from 'vitest'
import { buildMenuCreateArtifact } from '@/server/modules/chat/chat-menu-artifacts'
import { isMenuCreationRequest } from '@/server/modules/chat/chat-intent'
import type { ChatStoreContext } from '@/server/modules/chat/chat-context'
import { starterDataSeedPayloadSchema } from '@/shared/starter-seed-schemas'

const ctx = {
  permissions: ['products:manage', 'ai:approve_draft', 'suppliers:manage'],
  businessLabel: 'Kedai Kopi',
  supplierNames: [],
  products: [
    {
      name: 'Susu Segar',
      itemType: 'raw_material',
      unit: 'ml',
      costPriceIdr: 20,
      stockQty: 500
    }
  ]
} as unknown as ChatStoreContext

describe('menu creation from chat', () => {
  it('plans menu, ingredients and recipe, reusing what the store already has', () => {
    const { proposal } = buildMenuCreateArtifact(
      {
        kind: 'create_menu',
        menus: [
          {
            name: 'Es Kopi Pandan',
            category: 'Minuman',
            sellPriceIdr: 18_000,
            requiresKitchen: false,
            ingredients: [
              { name: 'susu segar', unit: 'gram', qty: 100, costPerUnitIdr: 99 },
              { name: 'Sirup Pandan', unit: 'ml', qty: 20, costPerUnitIdr: 100 }
            ]
          }
        ],
        suppliers: [{ name: 'Toko Karangan', leadTimeDays: 2 }]
      },
      ctx,
      { userText: 'buatkan menu es kopi pandan', sources: [], modelSearched: false }
    )
    const payload = starterDataSeedPayloadSchema.parse(proposal!.proposedPayload)
    expect(payload.products.map((item) => item.name)).toEqual([
      'Es Kopi Pandan',
      'Susu Segar',
      'Sirup Pandan'
    ])
    expect(payload.products[0]!.costPriceIdr).toBe(4000)
    expect(payload.recipes).toHaveLength(2)
    expect(payload.suppliers).toEqual([])
  })

  it('completes the recipe of an existing menu without touching one that has a recipe', () => {
    const menu = (name: string) => ({
      name,
      category: 'Minuman',
      sellPriceIdr: 1,
      requiresKitchen: false,
      ingredients: [{ name: 'Susu Segar', unit: 'ml' as const, qty: 100, costPerUnitIdr: 1 }]
    })
    const existing = { itemType: 'finished_good', category: 'Minuman', unit: 'porsi' }
    const store = {
      ...ctx,
      products: [
        ...ctx.products,
        { ...existing, name: 'Matcha Latte', sellPriceIdr: 22_000, hasRecipe: false },
        { ...existing, name: 'Kopi Susu', sellPriceIdr: 18_000, hasRecipe: true }
      ]
    } as unknown as ChatStoreContext
    const { proposal } = buildMenuCreateArtifact(
      { kind: 'create_menu', menus: [menu('matcha latte'), menu('Kopi Susu')] },
      store,
      { userText: 'lengkapi resep matcha latte', sources: [], modelSearched: false }
    )
    const payload = starterDataSeedPayloadSchema.parse(proposal!.proposedPayload)
    expect(proposal!.title).toBe('Lengkapi resep: Matcha Latte')
    expect(payload.products[0]).toMatchObject({ sellPriceIdr: 22_000, completeRecipe: true })
    expect(payload.recipes).toHaveLength(1)
  })

  it('recognises menu creation requests', () => {
    expect(isMenuCreationRequest('Lengkapi resep Matcha Latte')).toBe(true)
    expect(isMenuCreationRequest('Buatkan menu baru dari matcha')).toBe(true)
    expect(isMenuCreationRequest('Berapa omzet hari ini?')).toBe(false)
  })
})
