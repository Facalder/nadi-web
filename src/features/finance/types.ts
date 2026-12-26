import type {
  CashflowCategory,
  CashflowEntrySource,
  CashflowEntryType,
  CashflowSummaryPeriod,
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  PosShiftStatus,
  PosTransactionStatus
} from '@/shared/enums'
import type { MenuOptionSnapshot } from '@/shared/menu-options'

export type CashflowItem = {
  id: string
  entryType: CashflowEntryType
  category: CashflowCategory
  description: string
  amountIdr: number
  occurredAt: string
  entrySource: CashflowEntrySource
  shiftId: string | null
  purchaseOrderId: string | null
  createdAt: string
}

export type CashflowSummary = {
  period: CashflowSummaryPeriod
  posSalesTotalIdr: number
  posSalesCashIdr: number
  posSalesNonCashIdr: number
  posTxCount: number
  otherIncomeIdr: number
  expenseIdr: number
  poExpenseIdr: number
  totalInflowIdr: number
  totalOutflowIdr: number
  netCashflowIdr: number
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
  queueNumber: number | null
  customerName: string | null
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
  notes: string | null
  transactedAt: string
  items: Array<{
    id: string
    productNameSnapshot: string
    options: MenuOptionSnapshot[]
    note: string | null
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
  shiftId?: string | null
}
