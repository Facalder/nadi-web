import 'server-only'
import { hasPermission, type Permission } from '@/shared/permissions'
import type { listCashflowCursor } from './pos-cashflow-mutations'
import type { listTransactionItemsForOrders, listTransactionsCursor } from './pos-queries'
import type { listShiftsCursor } from './pos-shift-queries'
import type {
  CashflowEntryDto,
  PosKitchenOrderDto,
  PosShiftDto,
  PosTransactionDto,
  PosTransactionItemDto
} from './pos.types'

type ShiftRow = Awaited<ReturnType<typeof listShiftsCursor>>[number]
type TxRow = Awaited<ReturnType<typeof listTransactionsCursor>>[number]
type TxItemRow = Awaited<ReturnType<typeof listTransactionItemsForOrders>>[number]
type CashflowRow = Awaited<ReturnType<typeof listCashflowCursor>>[number]

export function mapKitchenOrderDto(row: TxRow, items: TxItem[]): PosKitchenOrderDto {
  return {
    id: row.id,
    receiptNo: row.receiptNo,
    queueNumber: row.queueNumber ?? null,
    customerName: row.customerNameSnapshot ?? null,
    orderType: row.orderType,
    tableLabel: row.tableLabel,
    fulfillmentStatus: row.fulfillmentStatus,
    status: row.status,
    voidReason: row.voidReason,
    voidedAt: row.voidedAt?.toISOString() ?? null,
    notes: row.notes,
    transactedAt: row.transactedAt.toISOString(),
    items: items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot,
      productCategory: item.productCategory,
      options: item.options,
      note: item.note,
      qty: item.qty
    }))
  }
}

export function mapShiftDto(row: ShiftRow): PosShiftDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    openedBy: row.openedBy,
    closedBy: row.closedBy,
    status: row.status,
    openingCashIdr: row.openingCashIdr,
    expectedCashIdr: row.expectedCashIdr,
    actualCashIdr: row.actualCashIdr,
    varianceIdr: row.varianceIdr,
    notes: row.notes,
    openedAt: row.openedAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null
  }
}

type TxItem = PosTransactionItemDto & { unitCostIdr: number }

export function groupTxItems(rows: TxItemRow[]): Map<string, TxItem[]> {
  const map = new Map<string, TxItem[]>()
  for (const row of rows) {
    const list = map.get(row.transactionId) ?? []
    list.push({
      id: row.id,
      productId: row.productId,
      productNameSnapshot: row.productNameSnapshot,
      productCategory: row.productCategory ?? null,
      options: row.optionsJson ?? [],
      note: row.note,
      qty: row.qty,
      unitPriceIdr: row.unitPriceIdr,
      unitCostIdr: row.unitCostIdr,
      discountIdr: row.discountIdr,
      lineTotalIdr: row.lineTotalIdr
    })
    map.set(row.transactionId, list)
  }
  return map
}

export function mapTransactionDto(
  row: TxRow,
  items: TxItem[],
  permissions: readonly Permission[]
): PosTransactionDto {
  const canSeeCost = hasPermission(permissions, 'products:manage')
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    shiftId: row.shiftId,
    receiptNo: row.receiptNo,
    queueNumber: row.queueNumber ?? null,
    businessDate: row.businessDate ?? null,
    cashierId: row.cashierId,
    customerId: row.customerId,
    customerName: row.customerNameSnapshot ?? null,
    appliedPromoId: row.appliedPromoId,
    orderType: row.orderType,
    tableLabel: row.tableLabel,
    fulfillmentStatus: row.fulfillmentStatus,
    paymentMethod: row.paymentMethod,
    paymentReference: row.paymentReference ?? null,
    subtotalIdr: row.subtotalIdr,
    discountIdr: row.discountIdr,
    serviceIdr: row.serviceIdr,
    taxIdr: row.taxIdr,
    totalIdr: row.totalIdr,
    amountPaidIdr: row.amountPaidIdr,
    changeIdr: row.changeIdr,
    status: row.status,
    voidReason: row.voidReason,
    voidedAt: row.voidedAt?.toISOString() ?? null,
    entrySource: row.entrySource,
    notes: row.notes,
    transactedAt: row.transactedAt.toISOString(),
    items: canSeeCost ? items : items.map((item) => ({ ...item, unitCostIdr: null }))
  }
}

export function mapCashflowDto(row: CashflowRow): CashflowEntryDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    entryType: row.entryType,
    category: row.category,
    description: row.description,
    amountIdr: row.amountIdr,
    occurredAt: row.occurredAt.toISOString(),
    entrySource: row.entrySource,
    shiftId: row.shiftId,
    purchaseOrderId: row.purchaseOrderId,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString()
  }
}

export const ALLOWED_KITCHEN_TRANSITIONS: Record<string, string[]> = {
  queued: ['preparing', 'ready', 'completed'],
  preparing: ['queued', 'ready', 'completed'],
  ready: ['preparing', 'completed'],
  completed: ['ready']
}
