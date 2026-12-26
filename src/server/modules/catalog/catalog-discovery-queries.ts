import 'server-only'
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  products,
  purchaseOrderItems,
  purchaseOrders,
  supplierPrices,
  suppliers,
  workspaces
} from '@/server/db/schema'
import type { Coordinates } from '@/shared/supplier-discovery'

export async function findStoreLocation(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({ latitude: workspaces.latitude, longitude: workspaces.longitude })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  const row = rows[0]
  return row && row.latitude !== null && row.longitude !== null
    ? { latitude: row.latitude, longitude: row.longitude }
    : null
}

export async function saveStoreLocation(
  db: AppDatabase,
  workspaceId: string,
  location: Coordinates,
  now: Date
): Promise<void> {
  await db
    .update(workspaces)
    .set({ ...location, updatedAt: now })
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
}

export async function listOfferSuppliers(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: suppliers.id,
      name: suppliers.name,
      phone: suppliers.phone,
      latitude: suppliers.latitude,
      longitude: suppliers.longitude
    })
    .from(suppliers)
    .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt)))
    .limit(200)
}

export async function listSupplierPriceHistory(
  db: AppDatabase,
  workspaceId: string,
  productId: string
) {
  const [manual, ordered] = await Promise.all([
    db
      .select({
        supplierId: supplierPrices.supplierId,
        unitPriceIdr: supplierPrices.unitPriceIdr,
        recordedAt: supplierPrices.createdAt
      })
      .from(supplierPrices)
      .where(
        and(
          eq(supplierPrices.workspaceId, workspaceId),
          eq(supplierPrices.productId, productId),
          isNull(supplierPrices.deletedAt)
        )
      )
      .orderBy(desc(supplierPrices.createdAt))
      .limit(200),
    db
      .select({
        supplierId: purchaseOrders.supplierId,
        unitPriceIdr: purchaseOrderItems.unitCostIdr,
        recordedAt: purchaseOrders.createdAt
      })
      .from(purchaseOrderItems)
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(
        and(
          eq(purchaseOrders.workspaceId, workspaceId),
          eq(purchaseOrderItems.productId, productId),
          inArray(purchaseOrders.status, ['issued', 'received']),
          isNull(purchaseOrders.deletedAt)
        )
      )
      .orderBy(desc(purchaseOrders.createdAt))
      .limit(200)
  ])
  return [...manual, ...ordered]
}

export async function hasSupplierAndProduct(
  db: AppDatabase,
  workspaceId: string,
  supplierId: string,
  productId: string
): Promise<boolean> {
  const [supplierRows, productRows] = await Promise.all([
    db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(
        and(
          eq(suppliers.id, supplierId),
          eq(suppliers.workspaceId, workspaceId),
          isNull(suppliers.deletedAt)
        )
      )
      .limit(1),
    db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.id, productId),
          eq(products.workspaceId, workspaceId),
          isNull(products.deletedAt)
        )
      )
      .limit(1)
  ])
  return supplierRows.length > 0 && productRows.length > 0
}

export async function insertSupplierPrice(
  db: AppDatabase,
  input: {
    workspaceId: string
    supplierId: string
    productId: string
    unitPriceIdr: number
    now: Date
  }
): Promise<void> {
  const { now, ...values } = input
  await db.insert(supplierPrices).values({ ...values, createdAt: now, updatedAt: now })
}
