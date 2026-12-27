import 'server-only'
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, lt, max, sum } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { activeProductFilter } from '@/server/db/product-filters'
import { availableQtySql } from '@/server/db/recipe-stock'
import {
  aiActionProposals,
  aiAgentRuns,
  cashflowEntries,
  customers,
  dailySalesRollups,
  posShifts,
  posTransactions,
  products,
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
  workspaceAiPolicies
} from '@/server/db/schema'
import { APP_CONSTANTS } from '@/shared/constants'
import type { GeneratedProposalDraft } from './hitl.types'

const DAY_MS = 86_400_000

export async function loadProductFacts(db: AppDatabase, workspaceId: string, sinceDate: string) {
  const [rows, sales] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        sellPriceIdr: products.sellPriceIdr,
        costPriceIdr: products.costPriceIdr,
        stockQty: availableQtySql,
        minStockThreshold: products.minStockThreshold,
        maxStockThreshold: products.maxStockThreshold,
        catalogVersion: products.catalogVersion,
        itemType: products.itemType,
        createdAt: products.createdAt
      })
      .from(products)
      .where(and(eq(products.workspaceId, workspaceId), activeProductFilter()))
      .limit(500),
    db
      .select({
        productId: dailySalesRollups.productId,
        units: sum(dailySalesRollups.unitsSold).mapWith(Number)
      })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, sinceDate)
        )
      )
      .groupBy(dailySalesRollups.productId)
  ])
  return { rows, sales: new Map(sales.map((item) => [item.productId, item.units ?? 0])) }
}

export async function loadMoneyFacts(db: AppDatabase, workspaceId: string, now: Date) {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS)
  const monthAgo = new Date(now.getTime() - 28 * DAY_MS)
  const expense = (from: Date, until: Date) =>
    db
      .select({ total: sum(cashflowEntries.amountIdr).mapWith(Number) })
      .from(cashflowEntries)
      .where(
        and(
          eq(cashflowEntries.workspaceId, workspaceId),
          eq(cashflowEntries.entryType, 'expense'),
          gte(cashflowEntries.occurredAt, from),
          lt(cashflowEntries.occurredAt, until),
          isNull(cashflowEntries.deletedAt)
        )
      )
  const [recent, prior, shifts] = await Promise.all([
    expense(weekAgo, now),
    expense(monthAgo, weekAgo),
    db
      .select({ varianceIdr: posShifts.varianceIdr })
      .from(posShifts)
      .where(
        and(
          eq(posShifts.workspaceId, workspaceId),
          eq(posShifts.status, 'closed'),
          gte(posShifts.openedAt, weekAgo),
          isNull(posShifts.deletedAt)
        )
      )
  ])
  return {
    expense7dIdr: recent[0]?.total ?? 0,
    priorWeeklyExpenseIdr: Math.round((prior[0]?.total ?? 0) / 3),
    cashVarianceIdr: shifts.reduce((total, row) => total + Math.abs(row.varianceIdr ?? 0), 0)
  }
}

export async function loadSupplierRows(db: AppDatabase, workspaceId: string) {
  const [rows, orders] = await Promise.all([
    db
      .select({ id: suppliers.id, name: suppliers.name, leadTimeDays: suppliers.leadTimeDays })
      .from(suppliers)
      .where(and(eq(suppliers.workspaceId, workspaceId), isNull(suppliers.deletedAt)))
      .limit(100),
    db
      .select({ supplierId: purchaseOrders.supplierId, total: count() })
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.workspaceId, workspaceId), isNull(purchaseOrders.deletedAt)))
      .groupBy(purchaseOrders.supplierId)
  ])
  return { rows, orders: new Map(orders.map((item) => [item.supplierId, item.total])) }
}

export async function loadSupplierPoPrices(
  db: AppDatabase,
  workspaceId: string,
  productIds: readonly string[]
) {
  if (productIds.length === 0) return []
  return db
    .select({
      productId: purchaseOrderItems.productId,
      supplierId: purchaseOrders.supplierId,
      unitPriceIdr: purchaseOrderItems.unitCostIdr,
      recordedAt: purchaseOrders.createdAt
    })
    .from(purchaseOrderItems)
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
    .where(
      and(
        eq(purchaseOrders.workspaceId, workspaceId),
        inArray(purchaseOrderItems.productId, [...productIds]),
        inArray(purchaseOrders.status, ['issued', 'received']),
        isNull(purchaseOrders.deletedAt)
      )
    )
    .orderBy(desc(purchaseOrders.createdAt))
    .limit(500)
}

export async function loadCustomerActivity(db: AppDatabase, workspaceId: string, since: Date) {
  return db
    .select({
      id: customers.id,
      name: customers.fullName,
      maskCode: customers.maskCode,
      doNotContact: customers.doNotContact,
      phone: customers.phone,
      createdAt: customers.createdAt,
      visits: count(posTransactions.id),
      spentIdr: sum(posTransactions.totalIdr).mapWith(Number),
      lastAt: max(posTransactions.transactedAt)
    })
    .from(customers)
    .innerJoin(
      posTransactions,
      and(
        eq(posTransactions.customerId, customers.id),
        eq(posTransactions.status, 'completed'),
        gte(posTransactions.transactedAt, since),
        isNull(posTransactions.deletedAt)
      )
    )
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        isNotNull(customers.maskCode),
        isNull(customers.deletedAt)
      )
    )
    .groupBy(customers.id)
    .orderBy(desc(sum(posTransactions.totalIdr)))
    .limit(100)
}

export async function loadRestockPolicy(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({
      autoRestockEnabled: workspaceAiPolicies.autoRestockEnabled,
      autoRestockMaxOrderIdr: workspaceAiPolicies.autoRestockMaxOrderIdr,
      autoRestockDailyMaxIdr: workspaceAiPolicies.autoRestockDailyMaxIdr,
      killSwitchActive: workspaceAiPolicies.killSwitchActive
    })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return rows[0] ?? null
}

export async function insertScreeningProposal(
  db: AppDatabase,
  input: {
    workspaceId: string
    actorId: string
    draft: GeneratedProposalDraft
    now: Date
  }
): Promise<string | null> {
  const { workspaceId, draft, now } = input
  const runId = crypto.randomUUID()
  const proposalId = crypto.randomUUID()
  await db.batch([
    db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId,
      triggerType: 'manual',
      triggeredBy: input.actorId,
      status: 'completed',
      modelId: 'deterministic-fallback',
      startedAt: now,
      completedAt: now,
      createdAt: now
    }),
    db
      .insert(aiActionProposals)
      .values({
        id: proposalId,
        workspaceId,
        runId,
        riskTier: draft.riskTier,
        actionType: draft.actionType,
        status: 'pending_approval',
        dedupeKey: draft.dedupeKey,
        title: draft.title,
        rationaleSummary: draft.rationaleSummary,
        maskedEvidenceRefsJson: JSON.stringify(draft.maskedEvidenceRefs),
        estimatedImpactIdr: draft.estimatedImpactIdr,
        proposedPayloadJson: JSON.stringify(draft.proposedPayload),
        targetEntityType: draft.targetEntityType ?? null,
        targetEntityId: draft.targetEntityId ?? null,
        expectedTargetVersion: draft.expectedTargetVersion ?? null,
        expiresAt: new Date(now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000),
        createdAt: now,
        updatedAt: now
      })
      .onConflictDoNothing()
  ])
  const inserted = await db
    .select({ id: aiActionProposals.id })
    .from(aiActionProposals)
    .where(
      and(eq(aiActionProposals.workspaceId, workspaceId), eq(aiActionProposals.id, proposalId))
    )
    .limit(1)
  return inserted[0]?.id ?? null
}
