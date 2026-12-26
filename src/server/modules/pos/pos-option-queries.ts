import 'server-only'
import { and, asc, eq, isNull } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { menuOptionGroups, menuOptions, productOptionGroups, products } from '@/server/db/schema'

export type CheckoutOptionGroup = {
  productId: string
  name: string
  minSelect: number
  maxSelect: number
  options: Array<{
    id: string
    name: string
    priceDeltaIdr: number
    ingredient: {
      id: string
      name: string
      unit: string
      qty: number
      stockQty: number
      minStockThreshold: number
      costPriceIdr: number
    } | null
  }>
}

export async function loadCheckoutOptionGroups(
  db: AppDatabase,
  workspaceId: string,
  productIds: string[]
): Promise<CheckoutOptionGroup[]> {
  const links = and(
    eq(productOptionGroups.workspaceId, workspaceId),
    inIds(productOptionGroups.productId, productIds),
    isNull(productOptionGroups.deletedAt),
    isNull(menuOptionGroups.deletedAt)
  )
  const [groups, options] = await Promise.all([
    db
      .select({
        id: menuOptionGroups.id,
        productId: productOptionGroups.productId,
        name: menuOptionGroups.name,
        minSelect: menuOptionGroups.minSelect,
        maxSelect: menuOptionGroups.maxSelect
      })
      .from(productOptionGroups)
      .innerJoin(menuOptionGroups, eq(menuOptionGroups.id, productOptionGroups.groupId))
      .where(links)
      .orderBy(asc(productOptionGroups.sortOrder)),
    db
      .selectDistinct({
        id: menuOptions.id,
        groupId: menuOptions.groupId,
        name: menuOptions.name,
        priceDeltaIdr: menuOptions.priceDeltaIdr,
        sortOrder: menuOptions.sortOrder,
        ingredientQty: menuOptions.ingredientQty,
        ingredientId: products.id,
        ingredientName: products.name,
        unit: products.unit,
        stockQty: products.stockQty,
        minStockThreshold: products.minStockThreshold,
        costPriceIdr: products.costPriceIdr
      })
      .from(productOptionGroups)
      .innerJoin(menuOptionGroups, eq(menuOptionGroups.id, productOptionGroups.groupId))
      .innerJoin(menuOptions, eq(menuOptions.groupId, menuOptionGroups.id))
      .leftJoin(
        products,
        and(eq(products.id, menuOptions.ingredientId), isNull(products.deletedAt))
      )
      .where(and(links, eq(menuOptions.isActive, true), isNull(menuOptions.deletedAt)))
      .orderBy(asc(menuOptions.sortOrder))
  ])
  return groups.map((group) => ({
    ...group,
    options: options
      .filter((option) => option.groupId === group.id)
      .map((option) => ({
        id: option.id,
        name: option.name,
        priceDeltaIdr: option.priceDeltaIdr,
        ingredient:
          option.ingredientId && option.ingredientQty
            ? {
                id: option.ingredientId,
                name: option.ingredientName ?? '',
                unit: option.unit ?? 'pcs',
                qty: option.ingredientQty,
                stockQty: option.stockQty ?? 0,
                minStockThreshold: option.minStockThreshold ?? 0,
                costPriceIdr: option.costPriceIdr ?? 0
              }
            : null
      }))
  }))
}
