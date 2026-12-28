import 'server-only'
import type {
  CashflowCategory,
  CashflowEntrySource,
  CashflowEntryType,
  CashflowSummaryPeriod,
  PosEntrySource,
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  PosShiftStatus,
  PosTransactionStatus
} from '@/shared/enums'
import type { MenuOptionSnapshot } from '@/shared/menu-options'

export type PosKitchenOrderDto = Pick<
  PosTransactionDto,
  | 'id'
  | 'receiptNo'
  | 'queueNumber'
  | 'customerName'
  | 'orderType'
  | 'tableLabel'
  | 'fulfillmentStatus'
  | 'status'
  | 'voidReason'
  | 'voidedAt'
  | 'notes'
  | 'transactedAt'
> & {
  items: Array<
    Pick<
      PosTransactionItemDto,
      'id' | 'productId' | 'productNameSnapshot' | 'productCategory' | 'options' | 'note' | 'qty'
    >
  >
}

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
  actualCashIdr: number | null
  notes?: string | null
}

export type PosCheckoutItemInput = {
  productId: string
  qty: number
  optionIds?: string[]
  note?: string | null
}

export type PosCheckoutInput = {
  shiftId?: string | null
  customerId?: string | null
  customerName?: string | null
  promoId?: string | null
  orderType?: PosOrderType
  tableLabel?: string | null
  paymentMethod: PosPaymentMethod
  paymentReference?: string | null
  amountPaidIdr: number
  idempotencyKey?: string
  notes?: string | null
  items: PosCheckoutItemInput[]
}

export type PosTransactionItemDto = {
  id: string
  productId: string
  productNameSnapshot: string
  productCategory: string | null
  options: MenuOptionSnapshot[]
  note: string | null
  qty: number
  unitPriceIdr: number
  unitCostIdr: number | null
  discountIdr: number
  lineTotalIdr: number
}

export type PosTransactionDto = {
  id: string
  workspaceId: string
  shiftId: string | null
  receiptNo: string
  queueNumber: number | null
  businessDate: string | null
  cashierId: string | null
  customerId: string | null
  customerName: string | null
  appliedPromoId: string | null
  orderType: PosOrderType
  tableLabel: string | null
  fulfillmentStatus: PosFulfillmentStatus
  paymentMethod: PosPaymentMethod
  paymentReference: string | null
  subtotalIdr: number
  discountIdr: number
  serviceIdr: number
  taxIdr: number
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
  refundOutsideDrawer?: boolean
}

export type UpdateKitchenStatusInput = {
  fulfillmentStatus: 'queued' | 'preparing' | 'ready' | 'completed'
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
  shiftId: string | null
  purchaseOrderId: string | null
  createdBy: string | null
  createdAt: string
}

export type CreateCashflowInput = {
  entryType: CashflowEntryType
  category?: CashflowCategory
  description: string
  amountIdr: number
  occurredAt?: string
  shiftId?: string | null
}

export type CashflowSummaryDto = {
  period: CashflowSummaryPeriod | 'custom'
  posSalesTotalIdr: number
  posSalesCashIdr: number
  posSalesNonCashIdr: number
  posTaxIdr: number
  posTxCount: number
  otherIncomeIdr: number
  expenseIdr: number
  poExpenseIdr: number
  nonRawMaterialExpenseIdr: number
  cogsIdr: number
  productsWithoutCostCount: number
  totalInflowIdr: number
  totalOutflowIdr: number
  netCashflowIdr: number
  estimatedProfitIdr: number
}

export type ListCashflowQuery = {
  cursor?: string
  limit?: number
  entryType?: CashflowEntryType
  category?: CashflowCategory
}
