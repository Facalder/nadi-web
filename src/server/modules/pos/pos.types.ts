import 'server-only'
import type {
  CashflowCategory,
  CashflowEntrySource,
  CashflowEntryType,
  PosEntrySource,
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  PosShiftStatus,
  PosTransactionStatus
} from '@/shared/enums'

export type PosShiftDto = {
  id: string
  workspaceId: string
  openedBy: string | null
  closedBy: string | null
  status: PosShiftStatus
  openingCashIdr: number
  expectedCashIdr: number | null
  actualCashIdr: number | null
  varianceIdr: number | null
  notes: string | null
  openedAt: string
  closedAt: string | null
}

export type OpenShiftInput = {
  openingCashIdr: number
  notes?: string | null
}

export type CloseShiftInput = {
  actualCashIdr: number
  notes?: string | null
}

export type PosCheckoutItemInput = {
  productId: string
  qty: number
}

export type PosCheckoutInput = {
  shiftId?: string | null
  customerId?: string | null
  promoId?: string | null
  orderType?: PosOrderType
  paymentMethod: PosPaymentMethod
  amountPaidIdr: number
  idempotencyKey?: string
  notes?: string | null
  items: PosCheckoutItemInput[]
}

export type PosTransactionItemDto = {
  id: string
  productId: string
  productNameSnapshot: string
  qty: number
  unitPriceIdr: number
  unitCostIdr: number
  discountIdr: number
  lineTotalIdr: number
}

export type PosTransactionDto = {
  id: string
  workspaceId: string
  shiftId: string | null
  receiptNo: string
  cashierId: string | null
  customerId: string | null
  appliedPromoId: string | null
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
  voidedAt: string | null
  entrySource: PosEntrySource
  notes: string | null
  transactedAt: string
  items: PosTransactionItemDto[]
}

export type VoidTransactionInput = {
  reason: string
}

export type UpdateKitchenStatusInput = {
  fulfillmentStatus: 'preparing' | 'ready' | 'completed'
}

export type ListTransactionsQuery = {
  cursor?: string
  limit?: number
  q?: string
  status?: PosTransactionStatus
  fulfillmentStatus?: PosFulfillmentStatus
  shiftId?: string
}

export type CashflowEntryDto = {
  id: string
  workspaceId: string
  entryType: CashflowEntryType
  category: CashflowCategory
  description: string
  amountIdr: number
  occurredAt: string
  entrySource: CashflowEntrySource
  createdBy: string | null
  createdAt: string
}

export type CreateCashflowInput = {
  entryType: CashflowEntryType
  category?: CashflowCategory
  description: string
  amountIdr: number
  occurredAt?: string
}

export type ListCashflowQuery = {
  cursor?: string
  limit?: number
  entryType?: CashflowEntryType
  category?: CashflowCategory
}
