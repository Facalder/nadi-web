import 'server-only'
import { and, count, desc, eq, gte, isNull, lt, lte, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { activeProductFilter } from '@/server/db/product-filters'
import {
  auditLogs,
  cashflowEntries,
  dailySalesRollups,
  posTransactions,
  products,
  trash,
  workspaceAiPolicies,
  workspaces
} from '@/server/db/schema'
import type { CashflowCategory, CashflowEntryType } from '@/shared/enums'
import type { CashflowWindow } from './pos-cashflow-breakdown.types'

const CASHFLOW_FIELDS = {
  id: cashflowEntries.id,
  workspaceId: cashflowEntries.workspaceId,
  entryType: cashflowEntries.entryType,
  category: cashflowEntries.category,
  description: cashflowEntries.description,
  amountIdr: cashflowEntries.amountIdr,
  occurredAt: cashflowEntries.occurredAt,
  entrySource: cashflowEntries.entrySource,
  shiftId: cashflowEntries.shiftId,
  purchaseOrderId: cashflowEntries.purchaseOrderId,
  createdBy: cashflowEntries.createdBy,
  createdAt: cashflowEntries.createdAt
}

export async function listCashflowCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    entryType?: CashflowEntryType
    category?: CashflowCategory
    cursorOccurredAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(cashflowEntries.workspaceId, params.workspaceId),
    isNull(cashflowEntries.deletedAt)
  ]
  if (params.entryType) {
    conditions.push(eq(cashflowEntries.entryType, params.entryType))
  }
  if (params.category) {
    conditions.push(eq(cashflowEntries.category, params.category))
  }
  if (params.cursorOccurredAt && params.cursorId) {
    const f = or(
      lt(cashflowEntries.occurredAt, params.cursorOccurredAt),
      and(
        eq(cashflowEntries.occurredAt, params.cursorOccurredAt),
        lt(cashflowEntries.id, params.cursorId)
      )
    )
    if (f) {
      conditions.push(f)
    }
  }
  return db
    .select(CASHFLOW_FIELDS)
    .from(cashflowEntries)
    .where(and(...conditions))
    .orderBy(desc(cashflowEntries.occurredAt), desc(cashflowEntries.id))
    .limit(params.limit + 1)
}

export async function findCashflowById(db: AppDatabase, workspaceId: string, entryId: string) {
  const rows = await db
    .select(CASHFLOW_FIELDS)
    .from(cashflowEntries)
    .where(
      and(
        eq(cashflowEntries.id, entryId),
        eq(cashflowEntries.workspaceId, workspaceId),
        isNull(cashflowEntries.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findCashflowWorkspaceTimezone(
  db: AppDatabase,
  workspaceId: string
): Promise<string> {
  const rows = await db
    .select({ timezone: workspaces.timezone })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0]?.timezone ?? 'Asia/Jakarta'
}

export async function queryCashflowSummaryTotals(
  db: AppDatabase,
  workspaceId: string,
  { since, until, sinceDateKey, untilDateKey }: CashflowWindow
) {
  const txConditions = [
    eq(posTransactions.workspaceId, workspaceId),
    eq(posTransactions.status, 'completed'),
    isNull(posTransactions.deletedAt)
  ]
  const cfConditions = [
    eq(cashflowEntries.workspaceId, workspaceId),
    isNull(cashflowEntries.deletedAt)
  ]
  const rollupConditions = [eq(dailySalesRollups.workspaceId, workspaceId)]
  if (since) {
    txConditions.push(gte(posTransactions.transactedAt, since))
    cfConditions.push(gte(cashflowEntries.occurredAt, since))
  }
  if (until) {
    txConditions.push(lt(posTransactions.transactedAt, until))
    cfConditions.push(lt(cashflowEntries.occurredAt, until))
  }
  if (sinceDateKey) {
    rollupConditions.push(gte(dailySalesRollups.businessDate, sinceDateKey))
  }
  if (untilDateKey) {
    rollupConditions.push(lte(dailySalesRollups.businessDate, untilDateKey))
  }
  const [txRows, cfRows, rollupRows, noCostRows] = await Promise.all([
    db
      .select({
        posSalesTotalIdr: sql<number>`COALESCE(SUM(${posTransactions.totalIdr}), 0)`,
        posSalesCashIdr: sql<number>`COALESCE(SUM(CASE WHEN ${posTransactions.paymentMethod} = 'cash' THEN ${posTransactions.totalIdr} ELSE 0 END), 0)`,
        posSalesNonCashIdr: sql<number>`COALESCE(SUM(CASE WHEN ${posTransactions.paymentMethod} != 'cash' THEN ${posTransactions.totalIdr} ELSE 0 END), 0)`,
        posTaxIdr: sql<number>`COALESCE(SUM(${posTransactions.taxIdr}), 0)`,
        posTxCount: count()
      })
      .from(posTransactions)
      .where(and(...txConditions)),
    db
      .select({
        otherIncomeIdr: sql<number>`COALESCE(SUM(CASE WHEN ${cashflowEntries.entryType} = 'other_income' THEN ${cashflowEntries.amountIdr} ELSE 0 END), 0)`,
        expenseIdr: sql<number>`COALESCE(SUM(CASE WHEN ${cashflowEntries.entryType} = 'expense' THEN ${cashflowEntries.amountIdr} ELSE 0 END), 0)`,
        poExpenseIdr: sql<number>`COALESCE(SUM(CASE WHEN ${cashflowEntries.entryType} = 'expense' AND ${cashflowEntries.entrySource} = 'purchase_order' THEN ${cashflowEntries.amountIdr} ELSE 0 END), 0)`,
        nonRawMaterialExpenseIdr: sql<number>`COALESCE(SUM(CASE WHEN ${cashflowEntries.entryType} = 'expense' AND ${cashflowEntries.category} != 'bahan_baku' THEN ${cashflowEntries.amountIdr} ELSE 0 END), 0)`
      })
      .from(cashflowEntries)
      .where(and(...cfConditions)),
    db
      .select({
        cogsIdr: sql<number>`COALESCE(SUM(${dailySalesRollups.cogsIdr}), 0)`
      })
      .from(dailySalesRollups)
      .where(and(...rollupConditions)),
    db
      .select({ total: count() })
      .from(products)
      .where(
        and(
          eq(products.workspaceId, workspaceId),
          eq(products.itemType, 'finished_good'),
          activeProductFilter(),
          sql`${products.costPriceIdr} <= 0`
        )
      )
  ])
  return {
    posSalesTotalIdr: Number(txRows[0]?.posSalesTotalIdr ?? 0),
    posSalesCashIdr: Number(txRows[0]?.posSalesCashIdr ?? 0),
    posSalesNonCashIdr: Number(txRows[0]?.posSalesNonCashIdr ?? 0),
    posTaxIdr: Number(txRows[0]?.posTaxIdr ?? 0),
    posTxCount: Number(txRows[0]?.posTxCount ?? 0),
    otherIncomeIdr: Number(cfRows[0]?.otherIncomeIdr ?? 0),
    expenseIdr: Number(cfRows[0]?.expenseIdr ?? 0),
    poExpenseIdr: Number(cfRows[0]?.poExpenseIdr ?? 0),
    nonRawMaterialExpenseIdr: Number(cfRows[0]?.nonRawMaterialExpenseIdr ?? 0),
    cogsIdr: Number(rollupRows[0]?.cogsIdr ?? 0),
    productsWithoutCostCount: Number(noCostRows[0]?.total ?? 0)
  }
}

export async function createCashflowBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    entryType: CashflowEntryType
    category: CashflowCategory
    description: string
    amountIdr: number
    occurredAt: Date
    shiftId: string | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(cashflowEntries).values({
      id: params.id,
      workspaceId: params.workspaceId,
      entryType: params.entryType,
      category: params.category,
      description: params.description,
      amountIdr: params.amountIdr,
      occurredAt: params.occurredAt,
      entrySource: 'manual',
      shiftId: params.shiftId,
      createdBy: params.actorId,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'cashflow_created',
      entityType: 'cashflow_entry',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeleteCashflowBatch(
  db: AppDatabase,
  params: {
    entryId: string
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
      .update(cashflowEntries)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(cashflowEntries.id, params.entryId),
          eq(cashflowEntries.workspaceId, params.workspaceId),
          isNull(cashflowEntries.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'cashflow_entry',
      entityId: params.entryId,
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
      action: 'cashflow_soft_deleted',
      entityType: 'cashflow_entry',
      entityId: params.entryId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
