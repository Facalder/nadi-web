import 'server-only'
import { posTransactions } from '@/server/db/schema'

export const TX_FIELDS = {
  id: posTransactions.id,
  workspaceId: posTransactions.workspaceId,
  shiftId: posTransactions.shiftId,
  receiptNo: posTransactions.receiptNo,
  queueNumber: posTransactions.queueNumber,
  businessDate: posTransactions.businessDate,
  cashierId: posTransactions.cashierId,
  customerId: posTransactions.customerId,
  customerNameSnapshot: posTransactions.customerNameSnapshot,
  appliedPromoId: posTransactions.appliedPromoId,
  orderType: posTransactions.orderType,
  tableLabel: posTransactions.tableLabel,
  fulfillmentStatus: posTransactions.fulfillmentStatus,
  paymentMethod: posTransactions.paymentMethod,
  paymentReference: posTransactions.paymentReference,
  subtotalIdr: posTransactions.subtotalIdr,
  discountIdr: posTransactions.discountIdr,
  serviceIdr: posTransactions.serviceIdr,
  taxIdr: posTransactions.taxIdr,
  totalIdr: posTransactions.totalIdr,
  amountPaidIdr: posTransactions.amountPaidIdr,
  changeIdr: posTransactions.changeIdr,
  status: posTransactions.status,
  voidReason: posTransactions.voidReason,
  voidedAt: posTransactions.voidedAt,
  entrySource: posTransactions.entrySource,
  notes: posTransactions.notes,
  transactedAt: posTransactions.transactedAt,
  updatedAt: posTransactions.updatedAt
}
