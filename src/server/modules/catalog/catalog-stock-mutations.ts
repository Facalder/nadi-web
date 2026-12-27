import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { buildEnsureCategoryStatements } from '@/server/db/product-category-helpers'
import { auditLogs, products, stockMovements, trash, workspaceAiPolicies } from '@/server/db/schema'
import { buildStockGuard } from '@/server/db/stock-guard'
import type { ProductItemType, ProductUnit } from '@/shared/enums'

export async function adjustProductStockBatch(
  db: AppDatabase,
  params: {
    productId: string
    workspaceId: string
    qtyDelta: number
    qtyAfter: number
    note: string | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    buildStockGuard(db, params.workspaceId, params.productId, Math.max(0, -params.qtyDelta)),
    db
      .update(products)
      .set({ stockQty: sql`${products.stockQty} + ${params.qtyDelta}`, updatedAt: params.now })
      .where(
        and(
          eq(products.id, params.productId),
          eq(products.workspaceId, params.workspaceId),
          isNull(products.deletedAt)
        )
      ),
    db.insert(stockMovements).values({
      workspaceId: params.workspaceId,
      productId: params.productId,
      movementType: 'manual_adjustment',
      qtyDelta: params.qtyDelta,
      qtyAfter: params.qtyAfter,
      referenceType: 'stock_adjust',
      referenceId: params.productId,
      note: params.note,
      actorId: params.actorId,
      createdAt: params.now
    }),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'product_stock_adjusted',
      entityType: 'product',
      entityId: params.productId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeleteProductBatch(
  db: AppDatabase,
  params: {
    productId: string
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
      .update(products)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(products.id, params.productId),
          eq(products.workspaceId, params.workspaceId),
          isNull(products.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'product',
      entityId: params.productId,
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
      action: 'product_soft_deleted',
      entityType: 'product',
      entityId: params.productId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function seedStarterProductsBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    items: Array<{
      id: string
      sku: string
      name: string
      category: string
      itemType: ProductItemType
      unit: ProductUnit
      requiresKitchen: boolean
      sellPriceIdr: number
      costPriceIdr: number
      stockQty: number
      minStockThreshold: number
    }>
    actorId: string
    now: Date
  }
): Promise<void> {
  if (params.items.length === 0) {
    return
  }
  const [first, ...rest] = [
    ...buildInsertStatements(
      db,
      products,
      params.items.map((item) => ({
        ...item,
        workspaceId: params.workspaceId,
        isActive: true,
        createdAt: params.now,
        updatedAt: params.now
      }))
    ),
    ...buildInsertStatements(
      db,
      stockMovements,
      params.items.map((item) => ({
        workspaceId: params.workspaceId,
        productId: item.id,
        movementType: 'manual_adjustment' as const,
        qtyDelta: item.stockQty,
        qtyAfter: item.stockQty,
        referenceType: 'starter_seed',
        referenceId: item.id,
        actorId: params.actorId,
        createdAt: params.now
      }))
    ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    ...buildEnsureCategoryStatements(
      db,
      params.workspaceId,
      params.items.map((item) => ({ name: item.category, itemType: item.itemType })),
      params.now
    )
  ]
  await db.batch([first, ...rest])
}
