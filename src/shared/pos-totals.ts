import type { PosOrderType } from './enums'

export type PosChargeRates = {
  taxRateBps: number
  serviceRateBps: number
}

export function computePosTotals({
  subtotalIdr,
  discountIdr,
  orderType,
  taxRateBps,
  serviceRateBps
}: PosChargeRates & { subtotalIdr: number; discountIdr: number; orderType: PosOrderType }) {
  const baseIdr = Math.max(0, subtotalIdr - discountIdr)
  const serviceIdr = orderType === 'dine_in' ? Math.round((baseIdr * serviceRateBps) / 10000) : 0
  const taxIdr = Math.round(((baseIdr + serviceIdr) * taxRateBps) / 10000)
  return { serviceIdr, taxIdr, totalIdr: baseIdr + serviceIdr + taxIdr }
}
