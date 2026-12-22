import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  products,
  purchaseOrderItems,
  purchaseOrders,
  stockMovements,
  trash,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { PurchaseOrderStatus } from '@/shared/enums'

export async function createPurchaseOrderBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    poNumber: string
    supplierId: string
    status: PurchaseOrderStatus
    totalIdr: number
    expectedAt: Date | null
    notes: string | null
    items: Array<{
      productId: string
      qtyOrdered: number
      unitCostIdr: number
      subtotalIdr: number
    }>
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(purchaseOrders).values({
      id: params.id,
      workspaceId: params.workspaceId,
      poNumber: params.poNumber,
      supplierId: params.supplierId,
      status: params.status,
      totalIdr: params.totalIdr,
      expectedAt: params.expectedAt,
      approvedBy: params.status === 'issued' ? params.actorId : null,
      approvedAt: params.status === 'issued' ? params.now : null,
      notes: params.notes,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(purchaseOrderItems).values(
      params.items.map((item) => ({
        workspaceId: params.workspaceId,
        purchaseOrderId: params.id,
        productId: item.productId,
        qtyOrdered: item.qtyOrdered,
        unitCostIdr: item.unitCostIdr,
        subtotalIdr: item.subtotalIdr,
        createdAt: params.now
      }))
    ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'purchase_order_created',
      entityType: 'purchase_order',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updatePoStatusBatch(
  db: AppDatabase,
  params: {
    poId: string
    workspaceId: string
    status: 'issued' | 'cancelled'
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(purchaseOrders)
      .set({
        status: params.status,
        ...(params.status === 'issued'
          ? { approvedBy: params.actorId, approvedAt: params.now }
          : {}),
        updatedAt: params.now
      })
      .where(
        and(
          eq(purchaseOrders.id, params.poId),
          eq(purchaseOrders.workspaceId, params.workspaceId),
          isNull(purchaseOrders.deletedAt)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: `purchase_order_${params.status}`,
      entityType: 'purchase_order',
      entityId: params.poId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function receivePurchaseOrderBatch(
  db: AppDatabase,
  params: {
    poId: string
    workspaceId: string
    items: Array<{ productId: string; qtyOrdered: number; nextStockQty: number }>
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stockUpdates = params.items.map((item) =>
    db
      .update(products)
      .set({ stockQty: sql`${products.stockQty} + ${item.qtyOrdered}`, updatedAt: params.now })
      .where(
        and(
          eq(products.id, item.productId),
          eq(products.workspaceId, params.workspaceId),
          isNull(products.deletedAt)
        )
      )
  )

  await db.batch([
    db
      .update(purchaseOrders)
      .set({ status: 'received', receivedAt: params.now, updatedAt: params.now })
      .where(
        and(
          eq(purchaseOrders.id, params.poId),
          eq(purchaseOrders.workspaceId, params.workspaceId),
          eq(purchaseOrders.status, 'issued'),
          isNull(purchaseOrders.deletedAt)
        )
      ),
    ...stockUpdates,
    db.insert(stockMovements).values(
      params.items.map((item) => ({
        workspaceId: params.workspaceId,
        productId: item.productId,
        movementType: 'po_receipt' as const,
        qtyDelta: item.qtyOrdered,
        qtyAfter: item.nextStockQty,
        referenceType: 'purchase_order',
        referenceId: params.poId,
        actorId: params.actorId,
        createdAt: params.now
      }))
    ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'purchase_order_received',
      entityType: 'purchase_order',
      entityId: params.poId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeletePurchaseOrderBatch(
  db: AppDatabase,
  params: {
    poId: string
    workspaceId: string
    displayName: string
    snapshotJson: string
    purgeAfter: Date
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(purchaseOrders)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(purchaseOrders.id, params.poId),
          eq(purchaseOrders.workspaceId, params.workspaceId),
          isNull(purchaseOrders.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'purchase_order',
      entityId: params.poId,
      displayName: params.displayName,
      snapshotJson: params.snapshotJson,
      deletedBy: params.actorId,
      deletedAt: params.now,
      purgeAfter: params.purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'purchase_order_soft_deleted',
      entityType: 'purchase_order',
      entityId: params.poId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
