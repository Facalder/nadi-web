import 'server-only'
import { and, desc, eq, inArray, isNull, ne, sum } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  productIngredients,
  products,
  purchaseOrderItems,
  purchaseOrders,
  suppliers
} from '@/server/db/schema'

export async function loadPurchaseInputs(db: AppDatabase, workspaceId: string) {
  const activeOrder = and(
    eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId),
    eq(purchaseOrders.workspaceId, workspaceId),
    isNull(purchaseOrders.deletedAt)
  )
  const [productRows, recipeRows, supplyRows, openRows] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        unit: products.unit,
        itemType: products.itemType,
        stockQty: products.stockQty,
        minStockThreshold: products.minStockThreshold,
        maxStockThreshold: products.maxStockThreshold
      })
      .from(products)
      .where(
        and(
          eq(products.workspaceId, workspaceId),
          eq(products.isActive, true),
          isNull(products.deletedAt)
        )
      ),
    db
      .select({
        productId: productIngredients.productId,
        ingredientId: productIngredients.ingredientId,
        qtyRequired: productIngredients.qtyRequired
      })
      .from(productIngredients)
      .where(
        and(eq(productIngredients.workspaceId, workspaceId), isNull(productIngredients.deletedAt))
      ),
    db
      .select({
        productId: purchaseOrderItems.productId,
        supplierId: suppliers.id,
        supplierName: suppliers.name,
        leadTimeDays: suppliers.leadTimeDays,
        unitCostIdr: purchaseOrderItems.unitCostIdr
      })
      .from(purchaseOrderItems)
      .innerJoin(purchaseOrders, and(activeOrder, ne(purchaseOrders.status, 'cancelled')))
      .innerJoin(
        suppliers,
        and(eq(suppliers.id, purchaseOrders.supplierId), isNull(suppliers.deletedAt))
      )
      .where(eq(purchaseOrderItems.workspaceId, workspaceId))
      .orderBy(desc(purchaseOrders.createdAt)),
    db
      .select({
        productId: purchaseOrderItems.productId,
        qty: sum(purchaseOrderItems.qtyOrdered).mapWith(Number)
      })
      .from(purchaseOrderItems)
      .innerJoin(
        purchaseOrders,
        and(activeOrder, inArray(purchaseOrders.status, ['draft', 'issued']))
      )
      .where(eq(purchaseOrderItems.workspaceId, workspaceId))
      .groupBy(purchaseOrderItems.productId)
  ])

  return { products: productRows, recipes: recipeRows, supply: supplyRows, openOrders: openRows }
}
