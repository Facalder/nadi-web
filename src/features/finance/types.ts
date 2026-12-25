import type {
  CashflowCategory,
  CashflowEntrySource,
  CashflowEntryType,
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  PosShiftStatus,
  PosTransactionStatus,
  ProductItemType,
  ProductUnit
} from '@/shared/enums'

export type CashflowItem = {
  id: string
  entryType: CashflowEntryType
  category: CashflowCategory
  description: string
  amountIdr: number
  occurredAt: string
  entrySource: CashflowEntrySource
  createdAt: string
}

export type ShiftItem = {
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

export type TransactionItem = {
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
  voidReason: string | null
  notes: string | null
  transactedAt: string
  items: Array<{
    id: string
    productNameSnapshot: string
    qty: number
    unitPriceIdr: number
    lineTotalIdr: number
  }>
}

export type CreateCashflowPayload = {
  entryType: CashflowEntryType
  category: CashflowCategory
  description: string
  amountIdr: number
}

export type KitchenProductStockItem = {
  id: string
  name: string
  category: string
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  stockQty: number
  minStockThreshold: number
  isActive: boolean
}
