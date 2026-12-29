import { safeStorage } from '@/lib/safe-storage'
import type { PosOrderType, PosPaymentMethod } from '@/shared/enums'
import { createRandomUuid } from '@/shared/random-id'
import type {
  PosCartLine,
  PosLineSelection,
  PosMenuOption,
  PosOptionGroup,
  PosProductItem
} from '../types'

export type PosCartDraft = {
  lines: PosCartLine[]
  orderType: PosOrderType
  tableLabel: string
  customerId: string | null
  customerName: string
  promoId: string | null
  paymentMethod: PosPaymentMethod
  paymentReference: string
  cashReceivedIdr: number | null
  notes: string
  draftKey: string
}

export type PosHeldOrder = {
  id: string
  label: string
  savedAt: string
  draft: PosCartDraft
}

const drafts = new Map<string, PosCartDraft>()
const heldCache = new Map<string, readonly PosHeldOrder[]>()
const EMPTY_HELD_ORDERS: readonly PosHeldOrder[] = []
const listeners = new Set<() => void>()

function heldStorageKey(cartKey: string): string {
  return `nadi:pos:held:${cartKey}`
}

function notify() {
  for (const listener of listeners) listener()
}

function createCartDraft(): PosCartDraft {
  return {
    lines: [],
    orderType: 'dine_in',
    tableLabel: '',
    customerId: null,
    customerName: '',
    promoId: null,
    paymentMethod: 'cash',
    paymentReference: '',
    cashReceivedIdr: null,
    notes: '',
    draftKey: createRandomUuid()
  }
}

export function subscribeCartDrafts(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function readCartDraft(cartKey: string): PosCartDraft {
  const existing = drafts.get(cartKey)
  if (existing) return existing
  const created = createCartDraft()
  drafts.set(cartKey, created)
  return created
}

export function updateCartDraft(
  cartKey: string,
  update: (draft: PosCartDraft) => Partial<PosCartDraft>
): void {
  const current = readCartDraft(cartKey)
  drafts.set(cartKey, { ...current, ...update(current) })
  notify()
}

export function resetCartDraft(cartKey: string): void {
  updateCartDraft(cartKey, ({ orderType, paymentMethod }) => ({
    ...createCartDraft(),
    orderType,
    paymentMethod
  }))
}

export function readHeldOrders(cartKey: string): readonly PosHeldOrder[] {
  const cached = heldCache.get(cartKey)
  if (cached) return cached
  const raw = safeStorage.get(heldStorageKey(cartKey))
  if (!raw) {
    heldCache.set(cartKey, EMPTY_HELD_ORDERS)
    return EMPTY_HELD_ORDERS
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    const valid = Array.isArray(parsed)
      ? parsed.filter(
          (entry): entry is PosHeldOrder =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof (entry as PosHeldOrder).id === 'string' &&
            typeof (entry as PosHeldOrder).label === 'string' &&
            Array.isArray((entry as PosHeldOrder).draft?.lines)
        )
      : EMPTY_HELD_ORDERS
    heldCache.set(cartKey, valid)
    return valid
  } catch {
    heldCache.set(cartKey, EMPTY_HELD_ORDERS)
    return EMPTY_HELD_ORDERS
  }
}

function writeHeldOrders(cartKey: string, next: PosHeldOrder[]): void {
  heldCache.set(cartKey, next)
  safeStorage.set(heldStorageKey(cartKey), JSON.stringify(next))
  notify()
}

export function holdCurrentCart(cartKey: string, label?: string): PosHeldOrder | null {
  const current = readCartDraft(cartKey)
  if (current.lines.length === 0) return null
  const autoLabel =
    label?.trim() ||
    current.customerName.trim() ||
    (current.tableLabel.trim() ? `Meja ${current.tableLabel.trim()}` : '') ||
    `Pesanan ${readHeldOrders(cartKey).length + 1}`
  const held: PosHeldOrder = {
    id: createRandomUuid(),
    label: autoLabel,
    savedAt: new Date().toISOString(),
    draft: { ...current, draftKey: createRandomUuid() }
  }
  const existing = [...readHeldOrders(cartKey)]
  writeHeldOrders(cartKey, [held, ...existing].slice(0, 20))
  resetCartDraft(cartKey)
  return held
}

export function restoreHeldOrder(cartKey: string, heldId: string): boolean {
  const existing = [...readHeldOrders(cartKey)]
  const target = existing.find((item) => item.id === heldId)
  if (!target) return false
  const current = readCartDraft(cartKey)
  const remaining = existing.filter((item) => item.id !== heldId)
  if (current.lines.length > 0) {
    remaining.unshift({
      id: createRandomUuid(),
      label:
        current.customerName.trim() ||
        (current.tableLabel.trim() ? `Meja ${current.tableLabel.trim()}` : 'Keranjang sebelumnya'),
      savedAt: new Date().toISOString(),
      draft: { ...current, draftKey: createRandomUuid() }
    })
  }
  const orderType = target.draft.orderType === 'retail' ? 'takeaway' : target.draft.orderType
  drafts.set(cartKey, { ...target.draft, orderType, draftKey: createRandomUuid() })
  writeHeldOrders(cartKey, remaining.slice(0, 20))
  return true
}

export function removeHeldOrder(cartKey: string, heldId: string): void {
  const remaining = readHeldOrders(cartKey).filter((item) => item.id !== heldId)
  writeHeldOrders(cartKey, remaining)
}

export function createCartLine(
  product: PosProductItem,
  { options, note }: PosLineSelection,
  qty: number
): PosCartLine {
  return {
    key: JSON.stringify([
      product.id,
      options.map((option) => option.id).sort((a, b) => a.localeCompare(b)),
      note
    ]),
    product,
    options,
    note,
    qty,
    unitPriceIdr: options.reduce((sum, option) => sum + option.priceDeltaIdr, product.sellPriceIdr)
  }
}

export function findShortProductIds(lines: readonly PosCartLine[]): string[] {
  const wanted = new Map<string, number>()
  for (const { product, qty } of lines) wanted.set(product.id, (wanted.get(product.id) ?? 0) + qty)
  const short = lines.filter(({ product }) => (wanted.get(product.id) ?? 0) > product.availableQty)
  return [...new Set(short.map((line) => line.product.id))]
}

export function refreshCartLines(
  lines: readonly PosCartLine[],
  products: readonly PosProductItem[],
  optionGroups: readonly PosOptionGroup[]
): PosCartLine[] {
  if (lines.length === 0) return []
  const productById = new Map(products.map((product) => [product.id, product]))
  const optionById = new Map<string, PosMenuOption>(
    optionGroups.flatMap((group) => group.options.map((option) => [option.id, option] as const))
  )
  return lines.map((line) =>
    createCartLine(
      productById.get(line.product.id) ?? line.product,
      {
        options: line.options.map((option) => optionById.get(option.id) ?? option),
        note: line.note
      },
      line.qty
    )
  )
}
