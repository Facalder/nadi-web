import 'server-only'
import { and, count, eq, gte, isNull, lt, sql, sum } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { activeProductFilter } from '@/server/db/product-filters'
import { availableQtySql } from '@/server/db/recipe-stock'
import {
  aiActionProposals,
  aiAgentRuns,
  dailySalesRollups,
  posShifts,
  posTransactions,
  products,
  workspaceAiPolicies,
  workspaces
} from '@/server/db/schema'

export async function findWorkspaceTimezone(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({ timezone: workspaces.timezone })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0]?.timezone
}

export async function sumRevenueOnDate(
  db: AppDatabase,
  workspaceId: string,
  businessDate: string
): Promise<number> {
  const rows = await db
    .select({ total: sum(dailySalesRollups.netRevenueIdr).mapWith(Number) })
    .from(dailySalesRollups)
    .where(
      and(
        eq(dailySalesRollups.workspaceId, workspaceId),
        eq(dailySalesRollups.businessDate, businessDate)
      )
    )
  return rows[0]?.total ?? 0
}

export async function countCompletedTransactions(
  db: AppDatabase,
  workspaceId: string,
  from: Date,
  until: Date
): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.status, 'completed'),
        isNull(posTransactions.deletedAt),
        gte(posTransactions.transactedAt, from),
        lt(posTransactions.transactedAt, until)
      )
    )
  return rows[0]?.total ?? 0
}

export async function hasOpenShift(db: AppDatabase, workspaceId: string): Promise<boolean> {
  const rows = await db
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
  return rows.length > 0
}

export async function countPendingApprovals(db: AppDatabase, workspaceId: string): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.status, 'pending_approval'),
        isNull(aiActionProposals.deletedAt)
      )
    )
  return rows[0]?.total ?? 0
}

export async function countLowStockProducts(db: AppDatabase, workspaceId: string): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, workspaceId),
        activeProductFilter(),
        sql`${availableQtySql} <= ${products.minStockThreshold}`
      )
    )
  return rows[0]?.total ?? 0
}

export async function hasWorkspaceBeenScanned(
  db: AppDatabase,
  workspaceId: string
): Promise<boolean> {
  const rows = await db
    .select({ lastProactiveScanAt: workspaceAiPolicies.lastProactiveScanAt })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return Boolean(rows[0]?.lastProactiveScanAt)
}

export async function hasRunningAgentScan(
  db: AppDatabase,
  workspaceId: string,
  now: Date
): Promise<boolean> {
  const staleBefore = new Date(now.getTime() - 90_000)
  const rows = await db
    .select({ id: aiAgentRuns.id })
    .from(aiAgentRuns)
    .where(
      and(
        eq(aiAgentRuns.workspaceId, workspaceId),
        eq(aiAgentRuns.status, 'running'),
        gte(aiAgentRuns.startedAt, staleBefore)
      )
    )
    .limit(1)
  return rows.length > 0
}
