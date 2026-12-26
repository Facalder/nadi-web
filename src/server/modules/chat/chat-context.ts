import 'server-only'
import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { availableQtySql, hasRecipeSql } from '@/server/db/recipe-stock'
import { posShifts, products, promos, suppliers, workspaces } from '@/server/db/schema'
import type { BusinessType } from '@/shared/enums'
import { formatBusinessType, type PRODUCT_UNIT_LABELS } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'

import { loadModuleSummaries, loadRevenueTotals, loadTopSellerIds } from './chat-context-queries'

export { buildDeterministicChatReply } from './chat-fallback'

const PRODUCT_LOAD_LIMIT = 500

export type ChatStoreContext = {
  workspaceName: string
  businessType: BusinessType
  businessTypeLabel: string | null
  businessLabel: string
  roleName: string
  permissions: readonly Permission[]
  products: Array<{
    id: string
    sku: string | null
    name: string
    category: string
    itemType: 'finished_good' | 'raw_material'
    unit: keyof typeof PRODUCT_UNIT_LABELS
    sellPriceIdr: number
    costPriceIdr: number
    stockQty: number
    minStockThreshold: number
    catalogVersion: number
    hasRecipe: boolean
  }>
  topSellerIds: string[]
  suppliers: Array<{ id: string; name: string }>
  supplierNames: string[]
  roleNames: string[]
  customerCount: number | null
  expense7dIdr: number | null
  upcomingEvents: Array<{ eventDate: string; title: string }>
  pendingProposals: Array<{ title: string; dedupeKey: string; actionType: string }>
  activePromos: Array<{ name: string; discountValue: number; promoType: string }>
  revenueTodayIdr: number | null
  revenue7dIdr: number | null
  hasOpenShift: boolean | null
}

export async function loadChatStoreContext(
  db: AppDatabase,
  workspaceId: string,
  roleName: string,
  permissions: readonly Permission[],
  now: Date
): Promise<ChatStoreContext> {
  const canProducts = hasPermission(permissions, 'products:read')
  const canSuppliers = hasPermission(permissions, 'suppliers:read')
  const canPromos = hasPermission(permissions, 'promos:read')
  const canSales = hasPermission(permissions, 'forecast:read')
  const canShift = hasPermission(permissions, 'pos:shift')

  const [wsRows, productRows, supplierRows, promoRows, shiftRows, moduleSummaries] =
    await Promise.all([
      db
        .select({
          name: workspaces.name,
          businessType: workspaces.businessType,
          businessTypeLabel: workspaces.businessTypeLabel,
          timezone: workspaces.timezone
        })
        .from(workspaces)
        .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
        .limit(1),
      canProducts
        ? db
            .select({
              id: products.id,
              sku: products.sku,
              name: products.name,
              category: products.category,
              itemType: products.itemType,
              unit: products.unit,
              sellPriceIdr: products.sellPriceIdr,
              costPriceIdr: products.costPriceIdr,
              stockQty: availableQtySql,
              minStockThreshold: products.minStockThreshold,
              catalogVersion: products.catalogVersion,
              hasRecipe: hasRecipeSql
            })
            .from(products)
            .where(
              and(
                eq(products.workspaceId, workspaceId),
                eq(products.isActive, true),
                isNull(products.deletedAt)
              )
            )
            .orderBy(asc(products.name))
            .limit(PRODUCT_LOAD_LIMIT)
        : Promise.resolve([]),
      canSuppliers
        ? db
            .select({ id: suppliers.id, name: suppliers.name })
            .from(suppliers)
            .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt)))
            .orderBy(asc(suppliers.name))
            .limit(100)
        : Promise.resolve([]),
      canPromos
        ? db
            .select({
              name: promos.name,
              discountValue: promos.discountValue,
              promoType: promos.promoType
            })
            .from(promos)
            .where(
              and(
                eq(promos.workspaceId, workspaceId),
                eq(promos.isActive, true),
                isNull(promos.deletedAt)
              )
            )
            .orderBy(desc(promos.createdAt))
            .limit(10)
        : Promise.resolve([]),
      canShift
        ? db
            .select({ id: posShifts.id })
            .from(posShifts)
            .where(
              and(
                eq(posShifts.workspaceId, workspaceId),
                eq(posShifts.status, 'open'),
                isNull(posShifts.deletedAt)
              )
            )
            .limit(1)
        : Promise.resolve([]),
      loadModuleSummaries(db, workspaceId, permissions, now)
    ])

  const ws = wsRows[0]
  const sales = canSales
    ? await loadRevenueTotals(db, workspaceId, ws?.timezone ?? 'Asia/Jakarta', now)
    : { revenueTodayIdr: null, revenue7dIdr: null }
  const topSellerIds = canSales
    ? await loadTopSellerIds(db, workspaceId, ws?.timezone ?? 'Asia/Jakarta', now)
    : []
  const businessType = ws?.businessType ?? 'coffee_shop'
  const businessTypeLabel = ws?.businessTypeLabel ?? null
  return {
    workspaceName: ws?.name ?? 'Tokomu',
    businessType,
    businessTypeLabel,
    businessLabel: formatBusinessType(businessType, businessTypeLabel),
    roleName,
    permissions,
    products: productRows,
    topSellerIds,
    suppliers: supplierRows,
    supplierNames: supplierRows.map((row) => row.name),
    ...moduleSummaries,
    activePromos: promoRows,
    ...sales,
    hasOpenShift: canShift ? shiftRows.length > 0 : null
  }
}
