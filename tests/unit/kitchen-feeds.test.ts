import { describe, expect, it } from 'vitest'
import { findKitchenOrder, placeKitchenOrder } from '@/features/kitchen/hooks/kitchen-feeds'
import type { KitchenOrderItem } from '@/features/kitchen/types'

function order(id: string, minute: number): KitchenOrderItem {
  return {
    id,
    receiptNo: id,
    queueNumber: null,
    customerName: null,
    orderType: 'takeaway',
    tableLabel: null,
    fulfillmentStatus: 'queued',
    status: 'completed',
    voidReason: null,
    voidedAt: null,
    notes: null,
    transactedAt: `2026-01-01T00:0${minute}:00.000Z`,
    items: []
  }
}

describe('placeKitchenOrder', () => {
  const first = order('a', 1)
  const second = order('b', 2)
  const feeds = { queue: [first, second], recent: [] }

  it('memindahkan tahap tanpa mengubah urutan antrean', () => {
    const next = placeKitchenOrder(feeds, { ...first, fulfillmentStatus: 'preparing' })
    expect(next.queue.map((item) => item.id)).toEqual(['a', 'b'])
    expect(next.queue[0].fulfillmentStatus).toBe('preparing')
  })

  it('memindahkan pesanan selesai ke daftar baru selesai lalu bisa dikembalikan', () => {
    const done = placeKitchenOrder(feeds, { ...first, fulfillmentStatus: 'completed' })
    expect(done.queue.map((item) => item.id)).toEqual(['b'])
    expect(findKitchenOrder(done, 'a')?.fulfillmentStatus).toBe('completed')

    const restored = placeKitchenOrder(done, first)
    expect(restored.queue.map((item) => item.id)).toEqual(['a', 'b'])
    expect(restored.recent).toEqual([])
  })
})
