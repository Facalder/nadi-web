import 'server-only'
import { and, desc, eq, getTableColumns, gt, isNull, lt, lte, notInArray, or } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiInsights,
  customerMessageSimulations,
  customers
} from '@/server/db/schema'
import { CUSTOMER_ACTION_TYPES } from '@/shared/enums'
import type {
  ListInsightsQuery,
  ListProposalsQuery,
  ListRunsQuery,
  ListSimulationsQuery
} from './hitl.types'

type TimestampCursor = { timestamp: Date; id: string }

function buildCursorCondition<TColId, TColCreated>(
  idCol: TColId,
  createdCol: TColCreated,
  cursor: TimestampCursor
) {
  return or(
    lt(createdCol as never, cursor.timestamp),
    and(eq(createdCol as never, cursor.timestamp), lt(idCol as never, cursor.id))
  )
}

export async function listInsightsCursor(
  db: AppDatabase,
  workspaceId: string,
  query: ListInsightsQuery,
  limit: number,
  cursor: TimestampCursor | null
) {
  const conditions = [eq(aiInsights.workspaceId, workspaceId), isNull(aiInsights.deletedAt)]
  if (query.reportPeriod) {
    conditions.push(eq(aiInsights.reportPeriod, query.reportPeriod))
  }
  if (query.insightType) {
    conditions.push(eq(aiInsights.insightType, query.insightType))
  }
  if (query.unacknowledgedOnly) {
    conditions.push(isNull(aiInsights.acknowledgedAt))
    const stillValid = or(isNull(aiInsights.validUntil), gt(aiInsights.validUntil, new Date()))
    if (stillValid) conditions.push(stillValid)
  }
  if (cursor) {
    const cond = buildCursorCondition(aiInsights.id, aiInsights.createdAt, cursor)
    if (cond) conditions.push(cond)
  }
  return db
    .select()
    .from(aiInsights)
    .where(and(...conditions))
    .orderBy(desc(aiInsights.createdAt), desc(aiInsights.id))
    .limit(limit + 1)
}

export async function findInsightById(db: AppDatabase, workspaceId: string, insightId: string) {
  const rows = await db
    .select()
    .from(aiInsights)
    .where(
      and(
        eq(aiInsights.workspaceId, workspaceId),
        eq(aiInsights.id, insightId),
        isNull(aiInsights.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function listProposalsCursor(
  db: AppDatabase,
  workspaceId: string,
  query: ListProposalsQuery,
  limit: number,
  cursor: TimestampCursor | null,
  includeCustomerActions: boolean
) {
  const conditions = [
    eq(aiActionProposals.workspaceId, workspaceId),
    isNull(aiActionProposals.deletedAt)
  ]
  if (!includeCustomerActions) {
    conditions.push(notInArray(aiActionProposals.actionType, [...CUSTOMER_ACTION_TYPES]))
  }
  if (query.riskTier !== undefined) {
    conditions.push(eq(aiActionProposals.riskTier, query.riskTier))
  }
  if (query.status) {
    conditions.push(eq(aiActionProposals.status, query.status))
  }
  if (query.actionType) {
    conditions.push(eq(aiActionProposals.actionType, query.actionType))
  }
  if (cursor) {
    const cond = buildCursorCondition(aiActionProposals.id, aiActionProposals.createdAt, cursor)
    if (cond) conditions.push(cond)
  }
  return db
    .select()
    .from(aiActionProposals)
    .where(and(...conditions))
    .orderBy(desc(aiActionProposals.createdAt), desc(aiActionProposals.id))
    .limit(limit + 1)
}

export async function findProposalById(db: AppDatabase, workspaceId: string, proposalId: string) {
  const rows = await db
    .select()
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.id, proposalId),
        isNull(aiActionProposals.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findProposalByIdempotency(
  db: AppDatabase,
  workspaceId: string,
  idempotencyKey: string
) {
  const rows = await db
    .select()
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.idempotencyKey, idempotencyKey),
        isNull(aiActionProposals.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function listRunsCursor(
  db: AppDatabase,
  workspaceId: string,
  query: ListRunsQuery,
  limit: number,
  cursor: TimestampCursor | null
) {
  const conditions = [eq(aiAgentRuns.workspaceId, workspaceId)]
  if (query.status) {
    conditions.push(eq(aiAgentRuns.status, query.status))
  }
  if (query.triggerType) {
    conditions.push(eq(aiAgentRuns.triggerType, query.triggerType))
  }
  if (cursor) {
    const cond = buildCursorCondition(aiAgentRuns.id, aiAgentRuns.createdAt, cursor)
    if (cond) conditions.push(cond)
  }
  return db
    .select()
    .from(aiAgentRuns)
    .where(and(...conditions))
    .orderBy(desc(aiAgentRuns.createdAt), desc(aiAgentRuns.id))
    .limit(limit + 1)
}

export async function listSimulationsCursor(
  db: AppDatabase,
  workspaceId: string,
  query: ListSimulationsQuery,
  limit: number,
  cursor: TimestampCursor | null
) {
  const conditions = [
    eq(customerMessageSimulations.workspaceId, workspaceId),
    isNull(customerMessageSimulations.deletedAt)
  ]
  if (query.status) {
    conditions.push(eq(customerMessageSimulations.status, query.status))
  }
  if (query.proposalId) {
    conditions.push(eq(customerMessageSimulations.proposalId, query.proposalId))
  }
  if (cursor) {
    const cond = buildCursorCondition(
      customerMessageSimulations.id,
      customerMessageSimulations.createdAt,
      cursor
    )
    if (cond) conditions.push(cond)
  }
  return selectSimulations(db)
    .where(and(...conditions))
    .orderBy(desc(customerMessageSimulations.createdAt), desc(customerMessageSimulations.id))
    .limit(limit + 1)
}

function selectSimulations(db: AppDatabase) {
  return db
    .select({
      ...getTableColumns(customerMessageSimulations),
      customerName: customers.fullName,
      customerPhone: customers.phone,
      doNotContact: customers.doNotContact
    })
    .from(customerMessageSimulations)
    .leftJoin(
      customers,
      and(eq(customers.id, customerMessageSimulations.customerId), isNull(customers.deletedAt))
    )
}

export async function findSimulationById(
  db: AppDatabase,
  workspaceId: string,
  simulationId: string
) {
  const rows = await selectSimulations(db)
    .where(
      and(
        eq(customerMessageSimulations.workspaceId, workspaceId),
        eq(customerMessageSimulations.id, simulationId),
        isNull(customerMessageSimulations.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findCustomerNamesByMaskCodes(
  db: AppDatabase,
  workspaceId: string,
  maskCodes: string[]
): Promise<Map<string, string>> {
  if (maskCodes.length === 0) return new Map()
  const rows = await db
    .select({ maskCode: customers.maskCode, fullName: customers.fullName })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        inIds(customers.maskCode, maskCodes),
        isNull(customers.deletedAt)
      )
    )
  return new Map(rows.map((row) => [row.maskCode, row.fullName]))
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
