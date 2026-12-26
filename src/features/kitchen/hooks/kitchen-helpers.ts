import type { KitchenOrderItem, KitchenProductStockItem } from '../types'

export type WaitUrgency = 'normal' | 'warning' | 'critical'

export type PrepAggregateItem = {
  name: string
  qty: number
  orderCount: number
}

export const ALL_STATION_CATEGORY = '__all__'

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

export function extractKitchenCategories(
  orders: readonly KitchenOrderItem[],
  products: readonly KitchenProductStockItem[]
): string[] {
  const set = new Set<string>()
  for (const product of products) {
    if (product.requiresKitchen && product.category.trim()) set.add(product.category.trim())
  }
  for (const order of orders) {
    for (const line of order.items) {
      if (line.productCategory?.trim()) set.add(line.productCategory.trim())
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'))
}

export function filterOrdersByCategory(
  orders: readonly KitchenOrderItem[],
  category: string
): KitchenOrderItem[] {
  if (category === ALL_STATION_CATEGORY) return [...orders]
  return orders
    .map((order) => ({
      ...order,
      items: order.items.map((line) => ({
        ...line,
        isOtherStation: (line.productCategory?.trim() ?? '') !== category
      }))
    }))
    .filter((order) => order.items.some((line) => !line.isOtherStation))
}

export function aggregatePrepItems(orders: readonly KitchenOrderItem[]): PrepAggregateItem[] {
  const map = new Map<string, { qty: number; orderIds: Set<string> }>()
  for (const order of orders) {
    if (order.fulfillmentStatus !== 'queued' && order.fulfillmentStatus !== 'preparing') {
      continue
    }
    for (const line of order.items) {
      if (line.isOtherStation) continue
      const optionNames = line.options.map((option) => option.name).join(', ')
      const name = optionNames
        ? `${line.productNameSnapshot} (${optionNames})`
        : line.productNameSnapshot
      const existing = map.get(name)
      if (existing) {
        existing.qty += line.qty
        existing.orderIds.add(order.id)
      } else {
        map.set(name, { qty: line.qty, orderIds: new Set([order.id]) })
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
        (p.requiresKitchen || p.itemType === 'raw_material') &&
        p.availableQty <= p.minStockThreshold
    )
    .sort((a, b) => a.availableQty - b.availableQty || a.name.localeCompare(b.name))
    .slice(0, 8)
  return { kitchenMenuCount, lowStockItems }
}

function playTones(tones: readonly number[], wave: OscillatorType): void {
  if (typeof window === 'undefined') return
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return
  try {
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = wave
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.001, now + idx * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.14 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.2)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.22)
    })
  } catch {
    return
  }
}

const KITCHEN_RINGTONE_SRC = '/pesanan-masuk.wav'

let sharedRingtoneAudio: HTMLAudioElement | null = null
let activeEndedHandler: (() => void) | null = null

function getRingtoneAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!sharedRingtoneAudio) {
    sharedRingtoneAudio = new Audio(KITCHEN_RINGTONE_SRC)
    sharedRingtoneAudio.preload = 'auto'
  }
  return sharedRingtoneAudio
}

function clearEndedHandler(): void {
  if (sharedRingtoneAudio && activeEndedHandler) {
    sharedRingtoneAudio.removeEventListener('ended', activeEndedHandler)
  }
  activeEndedHandler = null
}

export async function playIncomingOrderRingtone(onEnded?: () => void): Promise<boolean> {
  const audio = getRingtoneAudio()
  clearEndedHandler()
  if (!audio) {
    playTones([660, 880], 'sine')
    if (onEnded) window.setTimeout(onEnded, 500)
    return true
  }
  if (onEnded) {
    activeEndedHandler = () => {
      clearEndedHandler()
      onEnded()
    }
    audio.addEventListener('ended', activeEndedHandler)
  }
  try {
    audio.currentTime = 0
    await audio.play()
    return true
  } catch {
    clearEndedHandler()
    return false
  }
}

export function stopIncomingOrderRingtone(): void {
  clearEndedHandler()
  if (!sharedRingtoneAudio) return
  try {
    sharedRingtoneAudio.pause()
    sharedRingtoneAudio.currentTime = 0
  } catch {
    return
  }
}

export function playKitchenChime(): void {
  void playIncomingOrderRingtone()
}

export function playKitchenVoidAlert(): void {
  playTones([520, 390, 310], 'triangle')
}
