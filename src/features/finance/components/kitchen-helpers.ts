import type { KitchenProductStockItem, TransactionItem } from '../types'

export type WaitUrgency = 'normal' | 'warning' | 'critical'

export type PrepAggregateItem = {
  name: string
  qty: number
  orderCount: number
}

export function getElapsedMinutes(transactedAt: string, nowMs: number): number {
  const ts = new Date(transactedAt).getTime()
  if (!Number.isFinite(ts)) return 0
  return Math.max(0, Math.floor((nowMs - ts) / 60_000))
}

export function formatWaitDuration(elapsedMinutes: number): string {
  if (elapsedMinutes < 1) return 'Baru masuk'
  if (elapsedMinutes < 60) return `${elapsedMinutes} mnt`
  const hours = Math.floor(elapsedMinutes / 60)
  const mins = elapsedMinutes % 60
  return mins > 0 ? `${hours} j ${mins} m` : `${hours} jam`
}

export function getWaitUrgency(elapsedMinutes: number): WaitUrgency {
  if (elapsedMinutes >= 20) return 'critical'
  if (elapsedMinutes >= 10) return 'warning'
  return 'normal'
}

export function aggregatePrepItems(orders: readonly TransactionItem[]): PrepAggregateItem[] {
  const map = new Map<string, { qty: number; orderIds: Set<string> }>()
  for (const order of orders) {
    if (order.fulfillmentStatus !== 'queued' && order.fulfillmentStatus !== 'preparing') {
      continue
    }
    for (const line of order.items) {
      const existing = map.get(line.productNameSnapshot)
      if (existing) {
        existing.qty += line.qty
        existing.orderIds.add(order.id)
      } else {
        map.set(line.productNameSnapshot, { qty: line.qty, orderIds: new Set([order.id]) })
      }
    }
  }
  return Array.from(map.entries())
    .map(([name, info]) => ({ name, qty: info.qty, orderCount: info.orderIds.size }))
    .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name))
}

export function extractKitchenStockSummary(products: readonly KitchenProductStockItem[]) {
  const kitchenMenuCount = products.filter((p) => p.requiresKitchen).length
  const lowStockItems = products
    .filter(
      (p) =>
        (p.requiresKitchen || p.itemType === 'raw_material') && p.stockQty <= p.minStockThreshold
    )
    .sort((a, b) => a.stockQty - b.stockQty || a.name.localeCompare(b.name))
    .slice(0, 8)
  return { kitchenMenuCount, lowStockItems }
}

export function playKitchenChime(): void {
  if (typeof window === 'undefined') return
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return
  try {
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const tones = [660, 880]
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.001, now + idx * 0.12)
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.12 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.12)
      osc.stop(now + idx * 0.12 + 0.2)
    })
  } catch {
    return
  }
}
