import type {
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  PosShiftStatus,
  PosTransactionStatus,
  ProductItemType,
  ProductUnit,
  PromoType
} from '@/shared/enums'

export type PosProductItem = {
  id: string
  sku: string | null
  name: string
  category: string
  imageUrl: string | null
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  sellPriceIdr: number
  stockQty: number
  minStockThreshold: number
  isActive: boolean
}

export type PosPromoItem = {
  id: string
  code: string
  name: string
  promoType: PromoType
  discountValue: number
  minPurchaseIdr: number
  startsAt: string
  endsAt: string
  isActive: boolean
}

export type PosCustomerItem = {
  id: string
  fullName: string
  phone: string | null
}

export type PosShiftItem = {
  id: string
  status: PosShiftStatus
  openingCashIdr: number
  expectedCashIdr: number | null
  actualCashIdr: number | null
  varianceIdr: number | null
  notes: string | null
  openedAt: string
  closedAt: string | null
}

export type PosCheckoutPayload = {
  shiftId?: string | null
  customerId?: string | null
  promoId?: string | null
  orderType: PosOrderType
  paymentMethod: PosPaymentMethod
  amountPaidIdr: number
  idempotencyKey: string
  notes?: string | null
  items: Array<{ productId: string; qty: number }>
}

export type PosTransactionResult = {
  id: string
  receiptNo: string
  orderType: PosOrderType
  fulfillmentStatus: PosFulfillmentStatus
  paymentMethod: PosPaymentMethod
  subtotalIdr: number
  discountIdr: number
  totalIdr: number
  amountPaidIdr: number
  changeIdr: number
  status: PosTransactionStatus
  notes: string | null
  transactedAt: string
  items: Array<{
    id: string
    productId: string
    productNameSnapshot: string
    qty: number
    unitPriceIdr: number
    discountIdr: number
    lineTotalIdr: number
  }>
}

export type PosCartLine = {
  product: PosProductItem
  qty: number
}
