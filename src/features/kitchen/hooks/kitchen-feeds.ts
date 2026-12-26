import type { KitchenOrderItem } from '../types'

export type KitchenFeeds = {
  queue: readonly KitchenOrderItem[]
  recent: readonly KitchenOrderItem[]
}

function byQueueOrder(a: KitchenOrderItem, b: KitchenOrderItem): number {
  return a.transactedAt.localeCompare(b.transactedAt) || a.id.localeCompare(b.id)
}

export function findKitchenOrder(feeds: KitchenFeeds, txId: string): KitchenOrderItem | undefined {
  return (
    feeds.queue.find((order) => order.id === txId) ??
    feeds.recent.find((order) => order.id === txId)
  )
}

export function placeKitchenOrder(feeds: KitchenFeeds, order: KitchenOrderItem): KitchenFeeds {
  const queue = feeds.queue.filter((item) => item.id !== order.id)
  const recent = feeds.recent.filter((item) => item.id !== order.id)
  if (order.fulfillmentStatus === 'completed') return { queue, recent: [order, ...recent] }
  return { queue: [...queue, order].sort(byQueueOrder), recent }
}
