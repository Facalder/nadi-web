import 'server-only'
import { hasRecipeSql } from '@/server/db/recipe-stock'
import { and, eq, gte, isNull, sql } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  customerMessageSimulations,
  customers,
  productCategories,
  productIngredients,
  products,
  promos,
  suppliers
} from '@/server/db/schema'

export async function findProductForExecution(
  db: AppDatabase,
  workspaceId: string,
  productId: string
) {
  const rows = await db
    .select()
    .from(products)
    .where(
      and(
        eq(products.workspaceId, workspaceId),
        eq(products.id, productId),
        isNull(products.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findActiveProductsForExecution(
  db: AppDatabase,
  workspaceId: string,
  productIds: string[]
) {
  if (productIds.length === 0) {
    return []
  }
  return db
    .select({
      id: products.id,
      sellPriceIdr: products.sellPriceIdr,
      costPriceIdr: products.costPriceIdr
    })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, workspaceId),
        inIds(products.id, productIds),
        isNull(products.deletedAt)
      )
    )
}

export async function findPromoForExecution(db: AppDatabase, workspaceId: string, promoId: string) {
  const rows = await db
    .select()
    .from(promos)
    .where(
      and(eq(promos.workspaceId, workspaceId), eq(promos.id, promoId), isNull(promos.deletedAt))
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findSupplierForExecution(
  db: AppDatabase,
  workspaceId: string,
  supplierId: string
) {
  const rows = await db
    .select({ id: suppliers.id })
    .from(suppliers)
    .where(
      and(
        eq(suppliers.workspaceId, workspaceId),
        eq(suppliers.id, supplierId),
        isNull(suppliers.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findContactableCustomer(
  db: AppDatabase,
  workspaceId: string,
  maskCode: string,
  messagedSince: Date
) {
  const rows = await db
    .select({ id: customers.id, fullName: customers.fullName })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        eq(customers.maskCode, maskCode),
        eq(customers.doNotContact, false),
        isNull(customers.deletedAt)
      )
    )
    .limit(1)
  const customer = rows[0]
  if (!customer) return null
  const recent = await db
    .select({ id: customerMessageSimulations.id })
    .from(customerMessageSimulations)
    .where(
      and(
        eq(customerMessageSimulations.workspaceId, workspaceId),
        eq(customerMessageSimulations.customerId, customer.id),
        gte(customerMessageSimulations.createdAt, messagedSince),
        isNull(customerMessageSimulations.deletedAt)
      )
    )
    .limit(1)
  return recent.length > 0 ? null : customer
}

export async function findExistingCatalogIdentifiers(db: AppDatabase, workspaceId: string) {
  const [productRows, supplierRows] = await Promise.all([
    db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        itemType: products.itemType,
        hasRecipe: hasRecipeSql
      })
      .from(products)
      .where(and(eq(products.workspaceId, workspaceId), isNull(products.deletedAt))),
    db
      .select({ name: suppliers.name })
      .from(suppliers)
      .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt)))
  ])
  return {
    products: productRows,
    supplierNames: supplierRows.map((row) => row.name)
  }
}

export async function loadCatalogGapStats(db: AppDatabase, workspaceId: string) {
  const [supplierRows, catRows, recipeRows] = await Promise.all([
    db
      .select({ name: suppliers.name })
      .from(suppliers)
      .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt))),
    db
      .select({ total: sql<number>`count(*)` })
      .from(productCategories)
      .where(
        and(eq(productCategories.workspaceId, workspaceId), isNull(productCategories.deletedAt))
      ),
    db
      .select({ total: sql<number>`count(*)` })
      .from(productIngredients)
      .where(
        and(eq(productIngredients.workspaceId, workspaceId), isNull(productIngredients.deletedAt))
      )
  ])
  return {
    supplierNames: supplierRows.map((row) => row.name),
    categoryCount: Number(catRows[0]?.total ?? 0),
    recipeCount: Number(recipeRows[0]?.total ?? 0)
  }
}
