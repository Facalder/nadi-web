'use client'

import { useUnloadWarning } from '@/hooks/use-unload-warning'
import { useMemo, useSyncExternalStore } from 'react'
import type { PosOrderType, PosPaymentMethod } from '@/shared/enums'
import { computePosTotals, type PosChargeRates } from '@/shared/pos-totals'
import type {
  PosCartLine,
  PosCheckoutPayload,
  PosLineSelection,
  PosOptionGroup,
  PosProductItem,
  PosPromoItem
} from '../types'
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
  subscribeCartDrafts,
  updateCartDraft,
  type PosCartDraft
} from './pos-cart-store'

const EMPTY_HELD = [] as ReturnType<typeof readHeldOrders>

function estimatePromoDiscount(subtotalIdr: number, promo: PosPromoItem | null): number {
  if (!promo || subtotalIdr <= 0 || subtotalIdr < promo.minPurchaseIdr) return 0
  if (promo.promoType === 'percentage') {
    return Math.min(subtotalIdr, Math.floor((subtotalIdr * promo.discountValue) / 100))
  }
  return Math.min(subtotalIdr, promo.discountValue)
}

function mergeLine(lines: PosCartLine[], added: PosCartLine): PosCartLine[] {
  return lines.some((line) => line.key === added.key)
    ? lines.map((line) => (line.key === added.key ? { ...line, qty: line.qty + added.qty } : line))
    : [...lines, added]
}

function countProduct(lines: readonly PosCartLine[], productId: string): number {
  return lines.reduce((sum, line) => (line.product.id === productId ? sum + line.qty : sum), 0)
}

function buildLineActions(setLines: (update: (lines: PosCartLine[]) => PosCartLine[]) => void) {
  return {
    addLine: (product: PosProductItem, selection: PosLineSelection) =>
      setLines((prev) =>
        countProduct(prev, product.id) >= product.availableQty
          ? prev
          : mergeLine(prev, createCartLine(product, selection, 1))
      ),
    replaceLine: (key: string, selection: PosLineSelection) =>
      setLines((prev) => {
        const current = prev.find((line) => line.key === key)
        if (!current) return prev
        const next = createCartLine(current.product, selection, current.qty)
        if (prev.some((line) => line.key === next.key && line.key !== key)) {
          return mergeLine(
            prev.filter((line) => line.key !== key),
            next
          )
        }
        return prev.map((line) => (line.key === key ? next : line))
      }),
    changeQty: (key: string, delta: 1 | -1) =>
      setLines((prev) =>
        prev
          .map((line) =>
            line.key === key &&
            (delta < 0 || countProduct(prev, line.product.id) < line.product.availableQty)
              ? { ...line, qty: line.qty + delta }
              : line
          )
          .filter((line) => line.qty > 0)
      ),
    removeLine: (key: string) => setLines((prev) => prev.filter((line) => line.key !== key))
  }
}

function toCheckoutPayload(params: {
  draft: PosCartDraft
  lines: readonly PosCartLine[]
  shiftId: string | null
  selectedPromoId: string | null
  amountPaidIdr: number
}): PosCheckoutPayload {
  const { draft, lines, shiftId, selectedPromoId, amountPaidIdr } = params
  return {
    shiftId,
    customerId: draft.customerId,
    customerName: draft.customerId ? null : draft.customerName.trim() || null,
    promoId: selectedPromoId,
    orderType: draft.orderType,
    tableLabel: draft.orderType === 'dine_in' ? draft.tableLabel.trim() || null : null,
    paymentMethod: draft.paymentMethod,
    paymentReference: draft.paymentMethod === 'cash' ? null : draft.paymentReference.trim() || null,
    amountPaidIdr,
    idempotencyKey: draft.draftKey,
    notes: draft.notes.trim() || null,
    items: lines.map((line) => ({
      productId: line.product.id,
      qty: line.qty,
      optionIds: line.options.map((option) => option.id),
      note: line.note
    }))
  }
}

export function usePosCartState({
  cartKey,
  products,
  optionGroups,
  promos,
  rates
}: {
  cartKey: string
  products: readonly PosProductItem[]
  optionGroups: readonly PosOptionGroup[]
  promos: readonly PosPromoItem[]
  rates: PosChargeRates
}) {
  const getDraft = () => readCartDraft(cartKey)
  const draft = useSyncExternalStore(subscribeCartDrafts, getDraft, getDraft)
  const heldOrders = useSyncExternalStore(
    subscribeCartDrafts,
    () => readHeldOrders(cartKey),
    () => EMPTY_HELD
  )
  const lines = useMemo(
    () => refreshCartLines(draft.lines, products, optionGroups),
    [draft.lines, products, optionGroups]
  )
  const patch = (next: Partial<PosCartDraft>) => updateCartDraft(cartKey, () => next)
  const lineActions = buildLineActions((update) =>
    updateCartDraft(cartKey, (current) => ({
      lines: update(refreshCartLines(current.lines, products, optionGroups))
    }))
  )
  useUnloadWarning(lines.length > 0)

  const selectedPromo = useMemo(
    () => promos.find((promo) => promo.id === draft.promoId) ?? null,
    [promos, draft.promoId]
  )
  const subtotalIdr = lines.reduce((sum, line) => sum + line.unitPriceIdr * line.qty, 0)
  const discountIdr = estimatePromoDiscount(subtotalIdr, selectedPromo)
  const { serviceIdr, taxIdr, totalIdr } = computePosTotals({
    subtotalIdr,
    discountIdr,
    orderType: draft.orderType,
    ...rates
  })
  const amountPaidIdr =
    draft.paymentMethod === 'cash' ? (draft.cashReceivedIdr ?? totalIdr) : totalIdr

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const { product, qty } of lines) map.set(product.id, (map.get(product.id) ?? 0) + qty)
    return map
  }, [lines])

  return {
    ...lineActions,
    lines,
    heldOrders,
    orderType: draft.orderType,
    tableLabel: draft.tableLabel,
    customerId: draft.customerId,
    customerName: draft.customerName,
    promoId: selectedPromo?.id ?? null,
    paymentMethod: draft.paymentMethod,
    paymentReference: draft.paymentReference,
    amountPaidIdr,
    notes: draft.notes,
    subtotalIdr,
    discountIdr,
    serviceIdr,
    taxIdr,
    totalIdr,
    cartQtyMap,
    shortProductIds: findShortProductIds(lines),
    totalItemsCount: lines.reduce((sum, line) => sum + line.qty, 0),
    setOrderType: (next: PosOrderType) => patch({ orderType: next }),
    setTableLabel: (next: string) => patch({ tableLabel: next }),
    selectRegisteredCustomer: (id: string, fullName: string) =>
      patch({ customerId: id, customerName: fullName }),
    setGuestName: (name: string) => patch({ customerId: null, customerName: name }),
    clearCustomer: () => patch({ customerId: null, customerName: '' }),
    setPromoId: (next: string | null) => patch({ promoId: next }),
    setPaymentMethod: (next: PosPaymentMethod) => patch({ paymentMethod: next }),
    setPaymentReference: (next: string) => patch({ paymentReference: next }),
    setAmountPaidIdr: (amount: number) =>
      patch({ cashReceivedIdr: amount === totalIdr ? null : amount }),
    setNotes: (next: string) => patch({ notes: next }),
    holdOrder: (label?: string) => holdCurrentCart(cartKey, label),
    restoreHeldOrder: (heldId: string) => restoreHeldOrder(cartKey, heldId),
    removeHeldOrder: (heldId: string) => removeHeldOrder(cartKey, heldId),
    clearCart: () => resetCartDraft(cartKey),
    buildCheckoutPayload: (shiftId: string | null) =>
      toCheckoutPayload({
        draft,
        lines,
        shiftId,
        selectedPromoId: selectedPromo?.id ?? null,
        amountPaidIdr
      })
  }
}

export type PosCart = ReturnType<typeof usePosCartState>
