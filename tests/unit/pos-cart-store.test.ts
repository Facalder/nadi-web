import { describe, expect, it } from 'vitest'
import {
  createCartLine,
  findShortProductIds,
  holdCurrentCart,
  readCartDraft,
  readHeldOrders,
  refreshCartLines,
  removeHeldOrder,
  resetCartDraft,
  restoreHeldOrder,
  updateCartDraft
} from '@/features/pos/hooks/pos-cart-store'
import type { PosProductItem } from '@/features/pos/types'

const latte: PosProductItem = {
  id: 'latte',
  sku: null,
  name: 'Latte',
  category: 'Kopi',
  imageUrl: null,
  itemType: 'finished_good',
  unit: 'pcs',
  requiresKitchen: true,
  sellPriceIdr: 20000,
  availableQty: 5,
  minStockThreshold: 1,
  isActive: true,
  optionGroupIds: ['susu']
}
const oat = { id: 'oat', name: 'Oat', priceDeltaIdr: 5000, isActive: true, availableQty: null }

const noOptions = { options: [], note: null }

describe('pos cart store', () => {
  it('keeps each cashier and store cart separate', () => {
    updateCartDraft('kasir-a:toko', () => ({ lines: [createCartLine(latte, noOptions, 1)] }))
    expect(readCartDraft('kasir-a:toko').lines).toHaveLength(1)
    expect(readCartDraft('kasir-b:toko').lines).toHaveLength(0)
  })

  it('starts a new idempotency key after reset and keeps order preferences', () => {
    updateCartDraft('reset', () => ({
      lines: [createCartLine(latte, noOptions, 1)],
      notes: 'Tanpa gula',
      paymentMethod: 'qris'
    }))
    const before = readCartDraft('reset')
    resetCartDraft('reset')
    const after = readCartDraft('reset')
    expect(after).toMatchObject({ lines: [], notes: '', paymentMethod: 'qris' })
    expect(after.draftKey).not.toBe(before.draftKey)
  })

  it('reprices kept lines from the latest catalog and falls back when it is missing', () => {
    const line = createCartLine(latte, { options: [oat], note: null }, 2)
    const groups = [
      {
        id: 'susu',
        name: 'Susu',
        minSelect: 0,
        maxSelect: 1,
        options: [{ ...oat, priceDeltaIdr: 7000 }]
      }
    ]
    const [fresh] = refreshCartLines([line], [{ ...latte, sellPriceIdr: 22000 }], groups)
    expect(fresh).toMatchObject({ key: line.key, qty: 2, unitPriceIdr: 29000 })
    expect(refreshCartLines([line], [], [])).toEqual([line])
  })

  it('flags menus whose total quantity is above the remaining portions', () => {
    const scarce = { ...latte, availableQty: 2 }
    const plain = createCartLine(scarce, noOptions, 2)
    const withOat = createCartLine(scarce, { options: [oat], note: null }, 1)
    expect(findShortProductIds([plain])).toEqual([])
    expect(findShortProductIds([plain, withOat])).toEqual(['latte'])
  })

  it('turns an old held retail order into takeaway when restored', () => {
    const key = 'retail-hold:toko'
    updateCartDraft(key, () => ({
      lines: [createCartLine(latte, noOptions, 1)],
      orderType: 'retail'
    }))
    const held = holdCurrentCart(key)
    restoreHeldOrder(key, held!.id)
    expect(readCartDraft(key).orderType).toBe('takeaway')
  })

  it('holds, restores, and removes parked orders per cashier cart', () => {
    const key = 'hold-test:toko'
    updateCartDraft(key, () => ({
      lines: [createCartLine(latte, noOptions, 2)],
      customerName: 'Tamu A',
      tableLabel: '5'
    }))
    const held = holdCurrentCart(key)
    expect(held?.label).toBe('Tamu A')
    expect(readCartDraft(key).lines).toHaveLength(0)
    expect(readHeldOrders(key)).toHaveLength(1)

    expect(restoreHeldOrder(key, held!.id)).toBe(true)
    expect(readCartDraft(key).customerName).toBe('Tamu A')
    expect(readCartDraft(key).lines).toHaveLength(1)
    expect(readHeldOrders(key)).toHaveLength(0)

    const again = holdCurrentCart(key, 'Meja 5')
    removeHeldOrder(key, again!.id)
    expect(readHeldOrders(key)).toHaveLength(0)
  })

  it('returns a stable snapshot reference for empty held orders', () => {
    const key = 'empty-snapshot:toko'
    const first = readHeldOrders(key)
    const second = readHeldOrders(key)
    expect(second).toBe(first)
  })
})
