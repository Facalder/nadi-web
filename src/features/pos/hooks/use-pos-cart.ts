'use client'

import { useMemo, useState } from 'react'
import type { PosOrderType, PosPaymentMethod } from '@/shared/enums'
import type { PosCartLine, PosProductItem, PosPromoItem } from '../types'

function estimatePromoDiscount(subtotalIdr: number, promo: PosPromoItem | null): number {
  if (!promo || subtotalIdr <= 0 || subtotalIdr < promo.minPurchaseIdr) return 0
  if (promo.promoType === 'percentage') {
    return Math.min(subtotalIdr, Math.floor((subtotalIdr * promo.discountValue) / 100))
  }
  return Math.min(subtotalIdr, promo.discountValue)
}

export function usePosCartState(promos: readonly PosPromoItem[]) {
  const [lines, setLines] = useState<PosCartLine[]>([])
  const [orderType, setOrderType] = useState<PosOrderType>('dine_in')
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [promoId, setPromoId] = useState<string | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>('cash')
  const [amountPaidIdr, setAmountPaidIdr] = useState<number>(0)
  const [notes, setNotes] = useState('')
  const [draftKey, setDraftKey] = useState<string>(() => crypto.randomUUID())

  const selectedPromo = useMemo(
    () => promos.find((promo) => promo.id === promoId) ?? null,
    [promos, promoId]
  )
  const subtotalIdr = useMemo(
    () => lines.reduce((sum, line) => sum + line.product.sellPriceIdr * line.qty, 0),
    [lines]
  )
  const discountIdr = useMemo(
    () => estimatePromoDiscount(subtotalIdr, selectedPromo),
    [subtotalIdr, selectedPromo]
  )
  const totalIdr = Math.max(0, subtotalIdr - discountIdr)

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const line of lines) map.set(line.product.id, line.qty)
    return map
  }, [lines])

  const totalItemsCount = useMemo(() => lines.reduce((sum, line) => sum + line.qty, 0), [lines])

  function addProduct(product: PosProductItem) {
    setLines((prev) => {
      const existing = prev.find((l) => l.product.id === product.id)
      const nextTotal = totalIdr + product.sellPriceIdr
      if (!existing) {
        if (paymentMethod === 'cash' && amountPaidIdr < nextTotal) setAmountPaidIdr(nextTotal)
        return [...prev, { product, qty: 1 }]
      }
      if (existing.qty >= product.stockQty) return prev
      if (paymentMethod === 'cash' && amountPaidIdr < nextTotal) setAmountPaidIdr(nextTotal)
      return prev.map((l) => (l.product.id === product.id ? { ...l, qty: l.qty + 1 } : l))
    })
  }

  function changeQty(productId: string, delta: number) {
    setLines((prev) =>
      prev
        .map((line) =>
          line.product.id === productId
            ? { ...line, qty: Math.min(line.product.stockQty, line.qty + delta) }
            : line
        )
        .filter((line) => line.qty > 0)
    )
  }

  function removeLine(productId: string) {
    setLines((prev) => prev.filter((l) => l.product.id !== productId))
  }

  function clearCart() {
    setLines([])
    setPromoId(null)
    setCustomerId(null)
    setNotes('')
    setAmountPaidIdr(0)
    setDraftKey(crypto.randomUUID())
  }

  function changePaymentMethod(next: PosPaymentMethod) {
    setPaymentMethod(next)
    if (next === 'cash') setAmountPaidIdr(totalIdr)
  }

  return {
    lines,
    orderType,
    customerId,
    selectedPromo,
    paymentMethod,
    amountPaidIdr,
    notes,
    draftKey,
    subtotalIdr,
    discountIdr,
    totalIdr,
    cartQtyMap,
    totalItemsCount,
    setOrderType,
    setCustomerId,
    setPromoId,
    setAmountPaidIdr,
    setNotes,
    addProduct,
    changeQty,
    removeLine,
    clearCart,
    changePaymentMethod
  }
}
