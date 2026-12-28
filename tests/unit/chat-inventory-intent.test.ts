import { describe, expect, it } from 'vitest'
import { buildChatActionArtifacts } from '@/server/modules/chat/chat-artifacts'
import type { ChatStoreContext } from '@/server/modules/chat/chat-context'
import { inferInventoryIntent } from '@/server/modules/chat/chat-inventory-intent'

type P = ChatStoreContext['products'][number]

const product = (over: Partial<P> & Pick<P, 'id' | 'name'>): P => ({
  sku: null,
  category: 'Bahan Baku',
  itemType: 'raw_material',
  unit: 'pcs',
  sellPriceIdr: 0,
  costPriceIdr: 8000,
  stockQty: 0,
  minStockThreshold: 5,
  catalogVersion: 1,
  hasRecipe: false,
  ...over
})

const ctx: ChatStoreContext = {
  workspaceName: 'Kopi Caldera',
  businessType: 'coffee_shop',
  businessTypeLabel: null,
  businessLabel: 'Kedai Kopi',
  roleName: 'Pemilik',
  permissions: ['products:read', 'products:manage', 'suppliers:manage', 'ai:approve_draft'],
  products: [
    product({ id: 'adonan', name: 'Adonan Croissant Beku' }),
    product({
      id: 'butter',
      name: 'Butter Croissant',
      category: 'Pastry',
      itemType: 'finished_good',
      unit: 'porsi',
      sellPriceIdr: 20000,
      hasRecipe: true
    }),
    product({ id: 'susu', name: 'Susu UHT Full Cream', unit: 'ml', stockQty: 4000 })
  ],
  topSellerIds: [],
  suppliers: [
    { id: 's1', name: 'Roastery & Bahan Kopi' },
    { id: 's2', name: 'Distributor Susu & Kemasan' }
  ],
  supplierNames: ['Roastery & Bahan Kopi', 'Distributor Susu & Kemasan'],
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

describe('inferInventoryIntent', () => {
  it('prefers raw material and builds a stock adjustment', () => {
    const result = inferInventoryIntent('tambah stok bahan baku croissant 20', ctx, [])
    expect(result?.action).toEqual({
      kind: 'adjust_stock',
      productName: 'Adonan Croissant Beku',
      qtyDelta: 20
    })
  })

  it('sets absolute stock with "jadi"', () => {
    const result = inferInventoryIntent('ubah stok susu uht jadi 6000', ctx, [])
    expect(result?.action).toMatchObject({ kind: 'adjust_stock', qtyDelta: 2000 })
  })

  it('builds a purchase order and picks a related supplier', () => {
    const result = inferInventoryIntent('beli susu uht 5000', ctx, [])
    expect(result?.action).toEqual({
      kind: 'create_purchase_order',
      supplierName: 'Distributor Susu & Kemasan',
      items: [{ productName: 'Susu UHT Full Cream', qty: 5000 }]
    })
    const artifact = buildChatActionArtifacts(result!.action, ctx, {
      userText: '',
      sources: [],
      modelSearched: false
    })
    expect(artifact.proposal?.actionType).toBe('po_issue')
  })

  it('defaults purchase quantity and reuses recent conversation product', () => {
    const result = inferInventoryIntent('oke tolong pesankan', ctx, [
      { role: 'assistant', content: 'Stok Adonan Croissant Beku kosong' }
    ])
    expect(result?.action).toMatchObject({
      kind: 'create_purchase_order',
      items: [{ productName: 'Adonan Croissant Beku', qty: 10 }]
    })
  })

  it('ignores questions and customer messages', () => {
    expect(inferInventoryIntent('berapa stok susu?', ctx, [])).toBeNull()
    expect(inferInventoryIntent('pesan promo ke pelanggan', ctx, [])).toBeNull()
  })
})
