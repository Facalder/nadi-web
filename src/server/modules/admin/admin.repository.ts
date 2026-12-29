import 'server-only'
import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  dataImports,
  posTransactions,
  products,
  user,
  workspaceAiPolicies,
  workspaceMembers,
  workspaces
} from '@/server/db/schema'
import { buildTokenLikePatterns } from '@/shared/search-query'
import type { ListAdminWorkspacesQuery, RawSummaryCounts } from './admin.types'

type TimestampCursor = { timestamp: Date; id: string }

function buildStuckCondition(stuck: ListAdminWorkspacesQuery['stuck'], nowMs: number) {
  if (!stuck || stuck === 'all') return null
  const threeDaysAgoMs = nowMs - 3 * 86_400_000
  const emptyCatalog = sql`(${workspaces.createdAt} <= ${threeDaysAgoMs} AND NOT EXISTS (SELECT 1 FROM products WHERE products.workspace_id = ${workspaces.id} AND products.deleted_at IS NULL))`
  const highVoid = sql`(SELECT count(*) FROM pos_transactions WHERE pos_transactions.workspace_id = ${workspaces.id} AND pos_transactions.deleted_at IS NULL) >= 5 AND (SELECT count(*) FROM pos_transactions WHERE pos_transactions.workspace_id = ${workspaces.id} AND pos_transactions.deleted_at IS NULL AND pos_transactions.status = 'voided') * 4 >= (SELECT count(*) FROM pos_transactions WHERE pos_transactions.workspace_id = ${workspaces.id} AND pos_transactions.deleted_at IS NULL)`
  if (stuck === 'empty_catalog') return emptyCatalog
  if (stuck === 'high_void') return highVoid
  return sql`(${emptyCatalog} OR (${highVoid}))`
}

export async function loadPlatformSummaryCounts(db: AppDatabase): Promise<RawSummaryCounts> {
  const [userRows, wsRows, prodRows, txRows, importRows, runRows, proposalRows] = await Promise.all(
    [
      db
        .select({ deletedAt: user.deletedAt, count: sql<number>`count(*)` })
        .from(user)
        .groupBy(user.deletedAt),
      db
        .select({
          status: workspaces.status,
          businessType: workspaces.businessType,
          count: sql<number>`count(*)`
        })
        .from(workspaces)
        .where(isNull(workspaces.deletedAt))
        .groupBy(workspaces.status, workspaces.businessType),
      db
        .select({ count: sql<number>`count(*)` })
        .from(products)
        .where(isNull(products.deletedAt)),
      db
        .select({ status: posTransactions.status, count: sql<number>`count(*)` })
        .from(posTransactions)
        .where(isNull(posTransactions.deletedAt))
        .groupBy(posTransactions.status),
      db
        .select({
          isSynthetic: dataImports.isSynthetic,
          count: sql<number>`count(*)`,
          totalBytes: sql<number>`coalesce(sum(${dataImports.fileSizeBytes}), 0)`
        })
        .from(dataImports)
        .where(isNull(dataImports.deletedAt))
        .groupBy(dataImports.isSynthetic),
      db
        .select({
          status: aiAgentRuns.status,
          count: sql<number>`count(*)`,
          inputTokens: sql<number>`coalesce(sum(${aiAgentRuns.inputTokens}), 0)`,
          outputTokens: sql<number>`coalesce(sum(${aiAgentRuns.outputTokens}), 0)`
        })
        .from(aiAgentRuns)
        .groupBy(aiAgentRuns.status),
      db
        .select({ status: aiActionProposals.status, count: sql<number>`count(*)` })
        .from(aiActionProposals)
        .where(isNull(aiActionProposals.deletedAt))
        .groupBy(aiActionProposals.status)
    ]
  )

  return {
    userRows,
    wsRows,
    productsCount: Number(prodRows[0]?.count ?? 0),
    txRows,
    importRows,
    runRows,
    proposalRows
  }
}

export async function listWorkspacesCursor(
  db: AppDatabase,
  query: ListAdminWorkspacesQuery,
  limit: number,
  cursor: TimestampCursor | null
) {
  const conditions = [isNull(workspaces.deletedAt)]
  for (const pattern of buildTokenLikePatterns(query.q)) {
    const cond = or(
      sql`${workspaces.name} LIKE ${pattern} ESCAPE '\\'`,
      sql`${workspaces.slug} LIKE ${pattern} ESCAPE '\\'`,
      sql`${user.email} LIKE ${pattern} ESCAPE '\\'`
    )
    if (cond) conditions.push(cond)
  }
  if (query.status) conditions.push(eq(workspaces.status, query.status))
  if (query.businessType) conditions.push(eq(workspaces.businessType, query.businessType))
  const stuckCond = buildStuckCondition(query.stuck, Date.now())
  if (stuckCond) conditions.push(stuckCond)
  if (cursor) {
    const cond = or(
      lt(workspaces.createdAt, cursor.timestamp),
      and(eq(workspaces.createdAt, cursor.timestamp), lt(workspaces.id, cursor.id))
    )
    if (cond) conditions.push(cond)
  }

  return db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      ownerId: workspaces.ownerId,
      ownerEmail: user.email,
      businessType: workspaces.businessType,
      businessTypeLabel: workspaces.businessTypeLabel,
      status: workspaces.status,
      suspendedReason: workspaces.suspendedReason,
      timezone: workspaces.timezone,
      currency: workspaces.currency,
      createdAt: workspaces.createdAt
    })
    .from(workspaces)
    .innerJoin(user, eq(workspaces.ownerId, user.id))
    .where(and(...conditions))
    .orderBy(desc(workspaces.createdAt), desc(workspaces.id))
    .limit(limit + 1)
}

export async function loadWorkspaceStatsMap(db: AppDatabase, workspaceIds: string[]) {
  if (workspaceIds.length === 0) {
    return {
      productCounts: new Map<string, number>(),
      txStats: new Map<string, { total: number; voided: number }>()
    }
  }
  const [prodRows, txRows] = await Promise.all([
    db
      .select({ workspaceId: products.workspaceId, count: sql<number>`count(*)` })
      .from(products)
      .where(and(inArray(products.workspaceId, workspaceIds), isNull(products.deletedAt)))
      .groupBy(products.workspaceId),
    db
      .select({
        workspaceId: posTransactions.workspaceId,
        status: posTransactions.status,
        count: sql<number>`count(*)`
      })
      .from(posTransactions)
      .where(
        and(inArray(posTransactions.workspaceId, workspaceIds), isNull(posTransactions.deletedAt))
      )
      .groupBy(posTransactions.workspaceId, posTransactions.status)
  ])

  const productCounts = new Map<string, number>()
  for (const row of prodRows) {
    productCounts.set(row.workspaceId, Number(row.count))
  }
  const txStats = new Map<string, { total: number; voided: number }>()
  for (const row of txRows) {
    const cur = txStats.get(row.workspaceId) ?? { total: 0, voided: 0 }
    const count = Number(row.count)
    cur.total += count
    if (row.status === 'voided') {
      cur.voided += count
    }
    txStats.set(row.workspaceId, cur)
  }
  return { productCounts, txStats }
}

export async function findWorkspaceDetailNonPii(db: AppDatabase, workspaceId: string) {
  const wsRows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      ownerId: workspaces.ownerId,
      ownerEmail: user.email,
      businessType: workspaces.businessType,
      businessTypeLabel: workspaces.businessTypeLabel,
      status: workspaces.status,
      suspendedReason: workspaces.suspendedReason,
      timezone: workspaces.timezone,
      currency: workspaces.currency,
      createdAt: workspaces.createdAt
    })
    .from(workspaces)
    .innerJoin(user, eq(workspaces.ownerId, user.id))
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)

  const ws = wsRows[0]
  if (!ws) {
    return null
  }

  const [memberRows, policyRows, productSampleRows, importRows, runRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(workspaceMembers)
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), isNull(workspaceMembers.deletedAt))
      ),
    db
      .select()
      .from(workspaceAiPolicies)
      .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
      .limit(1),
    db
      .select({ name: products.name })
      .from(products)
      .where(and(eq(products.workspaceId, workspaceId), isNull(products.deletedAt)))
      .orderBy(desc(products.createdAt))
      .limit(10),
    db
      .select({
        id: dataImports.id,
        importType: dataImports.importType,
        originalFilename: dataImports.originalFilename,
        status: dataImports.status,
        isSynthetic: dataImports.isSynthetic,
        fileSizeBytes: dataImports.fileSizeBytes,
        createdAt: dataImports.createdAt
      })
      .from(dataImports)
      .where(and(eq(dataImports.workspaceId, workspaceId), isNull(dataImports.deletedAt)))
      .orderBy(desc(dataImports.createdAt))
      .limit(10),
    db
      .select({
        id: aiAgentRuns.id,
        triggerType: aiAgentRuns.triggerType,
        status: aiAgentRuns.status,
        modelId: aiAgentRuns.modelId,
        inputTokens: aiAgentRuns.inputTokens,
        outputTokens: aiAgentRuns.outputTokens,
        errorCode: aiAgentRuns.errorCode,
        createdAt: aiAgentRuns.createdAt
      })
      .from(aiAgentRuns)
      .where(eq(aiAgentRuns.workspaceId, workspaceId))
      .orderBy(desc(aiAgentRuns.createdAt))
      .limit(10)
  ])

  return {
    workspace: ws,
    membersCount: Number(memberRows[0]?.count ?? 0),
    policy: policyRows[0] ?? null,
    productNamesSample: productSampleRows.map((p) => p.name),
    recentImports: importRows,
    recentAiRuns: runRows
  }
}
