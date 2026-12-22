import 'server-only'
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, cashflowEntries, trash, workspaceAiPolicies } from '@/server/db/schema'
import type { CashflowCategory, CashflowEntryType } from '@/shared/enums'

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
    .select({
      id: cashflowEntries.id,
      workspaceId: cashflowEntries.workspaceId,
      entryType: cashflowEntries.entryType,
      category: cashflowEntries.category,
      description: cashflowEntries.description,
      amountIdr: cashflowEntries.amountIdr,
      occurredAt: cashflowEntries.occurredAt,
      entrySource: cashflowEntries.entrySource,
      createdBy: cashflowEntries.createdBy,
      createdAt: cashflowEntries.createdAt
    })
    .from(cashflowEntries)
    .where(and(...conditions))
    .orderBy(desc(cashflowEntries.occurredAt), desc(cashflowEntries.id))
    .limit(params.limit + 1)
}

export async function findCashflowById(db: AppDatabase, workspaceId: string, entryId: string) {
  const rows = await db
    .select({
      id: cashflowEntries.id,
      workspaceId: cashflowEntries.workspaceId,
      entryType: cashflowEntries.entryType,
      category: cashflowEntries.category,
      description: cashflowEntries.description,
      amountIdr: cashflowEntries.amountIdr,
      occurredAt: cashflowEntries.occurredAt,
      entrySource: cashflowEntries.entrySource,
      createdBy: cashflowEntries.createdBy,
      createdAt: cashflowEntries.createdAt
    })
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
