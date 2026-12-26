import 'server-only'
import { and, count, desc, eq, gte, isNull, sum } from 'drizzle-orm'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import { availableQtySql } from '@/server/db/recipe-stock'
import {
  aiActionProposals,
  businessCalendarEvents,
  cashflowEntries,
  customers,
  dailySalesRollups,
  posShifts,
  products,
  promos,
  suppliers,
  workspaceRoles,
  workspaces
} from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import type { BusinessType } from '@/shared/enums'
import { formatBusinessType, type PRODUCT_UNIT_LABELS } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'

export { buildDeterministicChatReply } from './chat-fallback'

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
  }>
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

async function loadRevenueTotals(
  db: AppDatabase,
  workspaceId: string,
  timezone: string,
  now: Date
) {
  const today = formatBusinessDate(now, timezone)
  const weekStart = addDaysToDateKey(today, -6)
  const [todayRows, weekRows] = await Promise.all([
    db
      .select({ total: sum(dailySalesRollups.netRevenueIdr).mapWith(Number) })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          eq(dailySalesRollups.businessDate, today)
        )
      ),
    db
      .select({ total: sum(dailySalesRollups.netRevenueIdr).mapWith(Number) })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, weekStart)
        )
      )
  ])
  return {
    revenueTodayIdr: todayRows[0]?.total ?? 0,
    revenue7dIdr: weekRows[0]?.total ?? 0
  }
}

async function loadModuleSummaries(
  db: AppDatabase,
  workspaceId: string,
  permissions: readonly Permission[],
  now: Date
) {
  const canRoles = hasPermission(permissions, 'roles:read')
  const canCustomers = hasPermission(permissions, 'customers:read')
  const canCashflow = hasPermission(permissions, 'cashflow:read')
  const canSales = hasPermission(permissions, 'forecast:read')
  const canAi = hasPermission(permissions, 'ai:read')
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000)
  const todayIso = now.toISOString().slice(0, 10)
  const [roleRows, customerRows, expenseRows, eventRows, pendingRows] = await Promise.all([
    canRoles
      ? db
          .select({ name: workspaceRoles.name })
          .from(workspaceRoles)
          .where(and(eq(workspaceRoles.workspaceId, workspaceId), isNull(workspaceRoles.deletedAt)))
          .limit(20)
      : Promise.resolve([]),
    canCustomers
      ? db
          .select({ total: count().mapWith(Number) })
          .from(customers)
          .where(and(eq(customers.workspaceId, workspaceId), isNull(customers.deletedAt)))
      : Promise.resolve([]),
    canCashflow
      ? db
          .select({ total: sum(cashflowEntries.amountIdr).mapWith(Number) })
          .from(cashflowEntries)
          .where(
            and(
              eq(cashflowEntries.workspaceId, workspaceId),
              eq(cashflowEntries.entryType, 'expense'),
              gte(cashflowEntries.occurredAt, weekAgo),
              isNull(cashflowEntries.deletedAt)
            )
          )
      : Promise.resolve([]),
    canSales
      ? db
          .select({
            eventDate: businessCalendarEvents.eventDate,
            title: businessCalendarEvents.title
          })
          .from(businessCalendarEvents)
          .where(
            and(
              eq(businessCalendarEvents.workspaceId, workspaceId),
              gte(businessCalendarEvents.eventDate, todayIso),
              isNull(businessCalendarEvents.deletedAt)
            )
          )
          .limit(5)
      : Promise.resolve([]),
    canAi
      ? db
          .select({
            title: aiActionProposals.title,
            dedupeKey: aiActionProposals.dedupeKey,
            actionType: aiActionProposals.actionType
          })
          .from(aiActionProposals)
          .where(
            and(
              eq(aiActionProposals.workspaceId, workspaceId),
              eq(aiActionProposals.status, 'pending_approval'),
              isNull(aiActionProposals.deletedAt)
            )
          )
          .orderBy(desc(aiActionProposals.createdAt))
          .limit(20)
      : Promise.resolve([])
  ])
  return {
    roleNames: roleRows.map((row) => row.name),
    customerCount: canCustomers ? (customerRows[0]?.total ?? 0) : null,
    expense7dIdr: canCashflow ? (expenseRows[0]?.total ?? 0) : null,
    upcomingEvents: eventRows,
    pendingProposals: pendingRows
  }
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
              catalogVersion: products.catalogVersion
            })
            .from(products)
            .where(
              and(
                eq(products.workspaceId, workspaceId),
                eq(products.isActive, true),
                isNull(products.deletedAt)
              )
            )
            .limit(60)
        : Promise.resolve([]),
      canSuppliers
        ? db
            .select({ name: suppliers.name })
            .from(suppliers)
            .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt)))
            .limit(20)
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
    supplierNames: supplierRows.map((row) => row.name),
    ...moduleSummaries,
    activePromos: promoRows,
    ...sales,
    hasOpenShift: canShift ? shiftRows.length > 0 : null
  }
}
