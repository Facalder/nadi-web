import 'server-only'
import { and, asc, desc, eq, gt, gte, isNotNull, isNull, lte, or, sql } from 'drizzle-orm'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import { activeProductFilter } from '@/server/db/product-filters'
import { availableQtySql, hasRecipeSql } from '@/server/db/recipe-stock'
import {
  aiActionProposals,
  aiAgentRuns,
  cashflowEntries,
  customerMessageSimulations,
  customers,
  dailySalesRollups,
  notificationPreferences,
  posShifts,
  products,
  promos,
  purchaseOrders,
  user,
  workspaceAiPolicies,
  workspaces
} from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { loadCatalogGapStats } from './hitl-execution-queries'

export async function loadDecisionHistoryForLearning(
  db: AppDatabase,
  workspaceId: string,
  since: Date
) {
  return db
    .select({
      dedupeKey: aiActionProposals.dedupeKey,
      actionType: aiActionProposals.actionType,
      status: aiActionProposals.status,
      decisionReason: aiActionProposals.decisionReason,
      decidedAt: aiActionProposals.decidedAt,
      proposedPayloadJson: aiActionProposals.proposedPayloadJson,
      approvedPayloadJson: aiActionProposals.approvedPayloadJson,
      poStatus: purchaseOrders.status,
      poUpdatedAt: purchaseOrders.updatedAt
    })
    .from(aiActionProposals)
    .leftJoin(purchaseOrders, eq(purchaseOrders.id, aiActionProposals.executedEntityId))
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        isNull(aiActionProposals.deletedAt),
        or(
          eq(aiActionProposals.status, 'pending_approval'),
          gte(aiActionProposals.decidedAt, since),
          gte(purchaseOrders.updatedAt, since)
        )
      )
    )
    .limit(200)
}

async function loadCoreScanEntities(db: AppDatabase, workspaceId: string) {
  const [wsRows, policyRows, recentProposals, productRows, gapStats] = await Promise.all([
    db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        businessType: workspaces.businessType,
        businessTypeLabel: workspaces.businessTypeLabel,
        timezone: workspaces.timezone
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
      .select({ status: aiActionProposals.status, decidedAt: aiActionProposals.decidedAt })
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
        stockQty: availableQtySql,
        hasRecipe: hasRecipeSql,
        minStockThreshold: products.minStockThreshold,
        catalogVersion: products.catalogVersion
      })
      .from(products)
      .where(and(eq(products.workspaceId, workspaceId), activeProductFilter())),
    loadCatalogGapStats(db, workspaceId)
  ])
  return {
    workspace: wsRows[0] ?? null,
    policy: policyRows[0] ?? null,
    recentProposals,
    products: productRows,
    ...gapStats
  }
}

async function loadActivityScanData(db: AppDatabase, workspaceId: string, now: Date) {
  const since = addDaysToDateKey(formatBusinessDate(now, 'Asia/Jakarta'), -28)
  const [shifts, rollups, customerRows, cashflows] = await Promise.all([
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
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, since)
        )
      ),
    db
      .select({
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
      .select({
        id: cashflowEntries.id,
        entryType: cashflowEntries.entryType,
        category: cashflowEntries.category,
        description: cashflowEntries.description,
        amountIdr: cashflowEntries.amountIdr
      })
      .from(cashflowEntries)
      .where(and(eq(cashflowEntries.workspaceId, workspaceId), isNull(cashflowEntries.deletedAt)))
      .orderBy(desc(cashflowEntries.occurredAt))
      .limit(50)
  ])
  return { shifts, rollups, customers: customerRows, cashflows }
}

export async function loadWorkspaceScanInputs(db: AppDatabase, workspaceId: string, now: Date) {
  const [core, activity] = await Promise.all([
    loadCoreScanEntities(db, workspaceId),
    loadActivityScanData(db, workspaceId, now)
  ])
  return { ...core, ...activity }
}

export async function findFollowUpPromo(db: AppDatabase, workspaceId: string, now: Date) {
  return (
    (
      await db
        .select({ name: promos.name })
        .from(promos)
        .where(
          and(
            eq(promos.workspaceId, workspaceId),
            eq(promos.isActive, true),
            isNull(promos.deletedAt),
            or(isNull(promos.startsAt), lte(promos.startsAt, now)),
            or(isNull(promos.endsAt), gte(promos.endsAt, now))
          )
        )
        .orderBy(desc(promos.createdAt))
        .limit(1)
    )[0]?.name ?? null
  )
}

export async function findQuietCustomers(
  db: AppDatabase,
  workspaceId: string,
  options: { quietBefore: Date; messagedSince: Date; limit: number }
) {
  return db
    .select({ maskCode: customers.maskCode, lastTransactionAt: customers.lastTransactionAt })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        isNull(customers.deletedAt),
        eq(customers.doNotContact, false),
        isNotNull(customers.phone),
        lte(customers.lastTransactionAt, options.quietBefore),
        sql`NOT EXISTS (SELECT 1 FROM ${customerMessageSimulations}
          WHERE customer_id = ${customers}.id AND deleted_at IS NULL
          AND created_at >= ${options.messagedSince.getTime()})`
      )
    )
    .orderBy(desc(customers.totalSpentIdr))
    .limit(options.limit)
}

export const countModelRunsSince = async (db: AppDatabase, workspaceId: string, since: Date) =>
  Number(
    (
      await db
        .select({ total: sql<number>`count(*)` })
        .from(aiAgentRuns)
        .where(
          and(
            eq(aiAgentRuns.workspaceId, workspaceId),
            gte(aiAgentRuns.createdAt, since),
            sql`${aiAgentRuns.modelId} <> 'deterministic-fallback'`
          )
        )
    )[0]?.total ?? 0
  )

export async function findOwnerContact(db: AppDatabase, workspaceId: string) {
  const [row] = await db
    .select({
      email: user.email,
      name: user.name,
      workspaceName: workspaces.name,
      mutedCategoriesJson: notificationPreferences.mutedCategoriesJson
    })
    .from(workspaces)
    .innerJoin(user, eq(user.id, workspaces.ownerId))
    .leftJoin(
      notificationPreferences,
      and(
        eq(notificationPreferences.userId, user.id),
        eq(notificationPreferences.workspaceId, workspaces.id)
      )
    )
    .where(eq(workspaces.id, workspaceId))
    .limit(1)
  return row ?? null
}

export async function findDueCronWorkspaces(db: AppDatabase, now: Date, limit: number) {
  const checkedBefore = new Date(now.getTime() - 3_600_000)
  return db
    .select({
      workspaceId: workspaceAiPolicies.workspaceId,
      scanIntervalHours: workspaceAiPolicies.scanIntervalHours,
      scanIntervalMinutes: workspaceAiPolicies.scanIntervalMinutes,
      nextScheduledScanAt: workspaceAiPolicies.nextScheduledScanAt
    })
    .from(workspaceAiPolicies)
    .where(
      and(
        eq(workspaceAiPolicies.proactiveScanEnabled, true),
        eq(workspaceAiPolicies.killSwitchActive, false),
        or(
          isNull(workspaceAiPolicies.nextScheduledScanAt),
          lte(workspaceAiPolicies.nextScheduledScanAt, now),
          and(
            isNull(workspaceAiPolicies.lastProactiveScanAt),
            isNotNull(workspaceAiPolicies.lastDataMutatedAt)
          ),
          and(
            gt(workspaceAiPolicies.lastDataMutatedAt, workspaceAiPolicies.lastProactiveScanAt),
            lte(workspaceAiPolicies.lastProactiveScanAt, checkedBefore)
          )
        )
      )
    )
    .orderBy(asc(workspaceAiPolicies.nextScheduledScanAt))
    .limit(limit)
}

export { findExpiredPendingProposals } from './hitl-queries'
