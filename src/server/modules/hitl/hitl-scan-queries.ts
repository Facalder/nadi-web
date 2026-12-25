import 'server-only'
import { and, desc, eq, inArray, isNull, lte, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  cashflowEntries,
  customers,
  dailySalesRollups,
  demandForecasts,
  posShifts,
  products,
  promos,
  suppliers,
  workspaceAiPolicies,
  workspaces
} from '@/server/db/schema'

export async function findActiveDedupeKeys(
  db: AppDatabase,
  workspaceId: string,
  dedupeKeys: string[]
): Promise<Set<string>> {
  if (dedupeKeys.length === 0) {
    return new Set()
  }
  const rows = await db
    .select({ dedupeKey: aiActionProposals.dedupeKey })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.status, 'pending_approval'),
        isNull(aiActionProposals.deletedAt),
        inArray(aiActionProposals.dedupeKey, dedupeKeys)
      )
    )
  return new Set(rows.map((r) => r.dedupeKey))
}

async function loadCoreScanEntities(db: AppDatabase, workspaceId: string) {
  const [wsRows, policyRows, recentProposals, productRows, supplierRows] = await Promise.all([
    db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        businessType: workspaces.businessType,
        timezone: workspaces.timezone,
        status: workspaces.status
      })
      .from(workspaces)
      .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
      .limit(1),
    db
      .select()
      .from(workspaceAiPolicies)
      .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
      .limit(1),
    db
      .select({
        status: aiActionProposals.status,
        decidedAt: aiActionProposals.decidedAt,
        createdAt: aiActionProposals.createdAt
      })
      .from(aiActionProposals)
      .where(
        and(eq(aiActionProposals.workspaceId, workspaceId), isNull(aiActionProposals.deletedAt))
      )
      .orderBy(desc(aiActionProposals.createdAt))
      .limit(5),
    db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        category: products.category,
        itemType: products.itemType,
        sellPriceIdr: products.sellPriceIdr,
        costPriceIdr: products.costPriceIdr,
        stockQty: products.stockQty,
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
      .limit(80),
    db
      .select({ id: suppliers.id, name: suppliers.name, leadTimeDays: suppliers.leadTimeDays })
      .from(suppliers)
      .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt)))
      .limit(20)
  ])
  return {
    workspace: wsRows[0] ?? null,
    policy: policyRows[0] ?? null,
    recentProposals,
    products: productRows,
    suppliers: supplierRows
  }
}

async function loadActivityScanData(db: AppDatabase, workspaceId: string) {
  const [shifts, rollups, forecasts, customerRows, cashflows] = await Promise.all([
    db
      .select({
        id: posShifts.id,
        varianceIdr: posShifts.varianceIdr,
        openedAt: posShifts.openedAt
      })
      .from(posShifts)
      .where(and(eq(posShifts.workspaceId, workspaceId), isNull(posShifts.deletedAt)))
      .orderBy(desc(posShifts.openedAt))
      .limit(10),
    db
      .select({
        businessDate: dailySalesRollups.businessDate,
        productId: dailySalesRollups.productId,
        unitsSold: dailySalesRollups.unitsSold,
        netRevenueIdr: dailySalesRollups.netRevenueIdr
      })
      .from(dailySalesRollups)
      .where(eq(dailySalesRollups.workspaceId, workspaceId))
      .orderBy(desc(dailySalesRollups.businessDate))
      .limit(60),
    db
      .select({
        productId: demandForecasts.productId,
        targetDate: demandForecasts.targetDate,
        predictedUnits: demandForecasts.predictedUnits,
        stockoutRiskScore: demandForecasts.stockoutRiskScore
      })
      .from(demandForecasts)
      .where(eq(demandForecasts.workspaceId, workspaceId))
      .orderBy(desc(demandForecasts.createdAt))
      .limit(40),
    db
      .select({
        id: customers.id,
        maskCode: customers.maskCode,
        segmentTag: customers.segmentTag,
        totalOrdersCount: customers.totalOrdersCount,
        totalSpentIdr: customers.totalSpentIdr
      })
      .from(customers)
      .where(and(eq(customers.workspaceId, workspaceId), isNull(customers.deletedAt)))
      .orderBy(desc(customers.totalSpentIdr))
      .limit(30),
    db
      .select({ entryType: cashflowEntries.entryType, amountIdr: cashflowEntries.amountIdr })
      .from(cashflowEntries)
      .where(and(eq(cashflowEntries.workspaceId, workspaceId), isNull(cashflowEntries.deletedAt)))
      .orderBy(desc(cashflowEntries.occurredAt))
      .limit(50)
  ])
  return { shifts, rollups, forecasts, customers: customerRows, cashflows }
}

export async function loadWorkspaceScanInputs(db: AppDatabase, workspaceId: string) {
  const [core, activity] = await Promise.all([
    loadCoreScanEntities(db, workspaceId),
    loadActivityScanData(db, workspaceId)
  ])
  return { ...core, ...activity }
}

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
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, workspaceId),
        inArray(products.id, productIds),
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

export async function resolveCustomersByMaskCodes(
  db: AppDatabase,
  workspaceId: string,
  maskCodes: string[]
) {
  if (maskCodes.length === 0) {
    return []
  }
  return db
    .select({ id: customers.id, maskCode: customers.maskCode })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        isNull(customers.deletedAt),
        inArray(customers.maskCode, maskCodes)
      )
    )
}

export async function findDueCronWorkspaces(db: AppDatabase, now: Date, limit: number) {
  return db
    .select({
      workspaceId: workspaceAiPolicies.workspaceId,
      scanIntervalHours: workspaceAiPolicies.scanIntervalHours
    })
    .from(workspaceAiPolicies)
    .where(
      and(
        eq(workspaceAiPolicies.proactiveScanEnabled, true),
        eq(workspaceAiPolicies.killSwitchActive, false),
        or(
          isNull(workspaceAiPolicies.nextScheduledScanAt),
          lte(workspaceAiPolicies.nextScheduledScanAt, now)
        )
      )
    )
    .limit(limit)
}

export async function findExpiredPendingProposals(db: AppDatabase, now: Date, limit: number) {
  return db
    .select({ id: aiActionProposals.id })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.status, 'pending_approval'),
        isNull(aiActionProposals.deletedAt),
        lte(aiActionProposals.expiresAt, now)
      )
    )
    .limit(limit)
}
