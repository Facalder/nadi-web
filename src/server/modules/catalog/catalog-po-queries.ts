import 'server-only'
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  products,
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
  workspaceAiPolicies
} from '@/server/db/schema'

export async function listPurchaseOrdersCursor(
  db: AppDatabase,
  params: { workspaceId: string; cursorCreatedAt?: Date; cursorId?: string; limit: number }
) {
  const conditions = [
    eq(purchaseOrders.workspaceId, params.workspaceId),
    isNull(purchaseOrders.deletedAt)
  ]
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      lt(purchaseOrders.createdAt, params.cursorCreatedAt),
      and(
        eq(purchaseOrders.createdAt, params.cursorCreatedAt),
        lt(purchaseOrders.id, params.cursorId)
      )
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }
  return db
    .select({
      id: purchaseOrders.id,
      workspaceId: purchaseOrders.workspaceId,
      poNumber: purchaseOrders.poNumber,
      supplierId: purchaseOrders.supplierId,
      supplierName: suppliers.name,
      status: purchaseOrders.status,
      totalIdr: purchaseOrders.totalIdr,
      expectedAt: purchaseOrders.expectedAt,
      receivedAt: purchaseOrders.receivedAt,
      notes: purchaseOrders.notes,
      createdAt: purchaseOrders.createdAt,
      updatedAt: purchaseOrders.updatedAt
    })
    .from(purchaseOrders)
    .innerJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
    .where(and(...conditions))
    .orderBy(desc(purchaseOrders.createdAt), desc(purchaseOrders.id))
    .limit(params.limit + 1)
}

export async function findPurchaseOrderById(db: AppDatabase, workspaceId: string, poId: string) {
  const rows = await db
    .select({
      id: purchaseOrders.id,
      workspaceId: purchaseOrders.workspaceId,
      poNumber: purchaseOrders.poNumber,
      supplierId: purchaseOrders.supplierId,
      supplierName: suppliers.name,
      status: purchaseOrders.status,
      totalIdr: purchaseOrders.totalIdr,
      expectedAt: purchaseOrders.expectedAt,
      receivedAt: purchaseOrders.receivedAt,
      notes: purchaseOrders.notes,
      createdAt: purchaseOrders.createdAt,
      updatedAt: purchaseOrders.updatedAt
    })
    .from(purchaseOrders)
    .innerJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
    .where(
      and(
        eq(purchaseOrders.id, poId),
        eq(purchaseOrders.workspaceId, workspaceId),
        isNull(purchaseOrders.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findPurchaseOrderByNumber(
  db: AppDatabase,
  workspaceId: string,
  poNumber: string
) {
  const rows = await db
    .select({ id: purchaseOrders.id })
    .from(purchaseOrders)
    .where(
      and(
        eq(purchaseOrders.workspaceId, workspaceId),
        eq(purchaseOrders.poNumber, poNumber),
        isNull(purchaseOrders.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findWorkspacePoPolicyLimits(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({
      maxPoAmountIdr: workspaceAiPolicies.maxPoAmountIdr,
      managerMaxPoAmountIdr: workspaceAiPolicies.managerMaxPoAmountIdr
    })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return rows[0] ?? null
}

export async function listPoItemsForOrders(db: AppDatabase, workspaceId: string, poIds: string[]) {
  if (poIds.length === 0) {
    return []
  }
  return db
    .select({
      id: purchaseOrderItems.id,
      purchaseOrderId: purchaseOrderItems.purchaseOrderId,
      productId: purchaseOrderItems.productId,
      productName: products.name,
      currentStockQty: products.stockQty,
      qtyOrdered: purchaseOrderItems.qtyOrdered,
      unitCostIdr: purchaseOrderItems.unitCostIdr,
      subtotalIdr: purchaseOrderItems.subtotalIdr
    })
    .from(purchaseOrderItems)
    .innerJoin(products, eq(purchaseOrderItems.productId, products.id))
    .where(
      and(
        eq(purchaseOrderItems.workspaceId, workspaceId),
        inIds(purchaseOrderItems.purchaseOrderId, poIds)
      )
    )
}
