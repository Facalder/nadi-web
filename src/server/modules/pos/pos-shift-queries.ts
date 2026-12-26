import 'server-only'
import { and, desc, eq, isNull, lt, ne, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  cashflowEntries,
  posShifts,
  posTransactions,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { PosShiftStatus } from '@/shared/enums'

const SHIFT_FIELDS = {
  id: posShifts.id,
  workspaceId: posShifts.workspaceId,
  openedBy: posShifts.openedBy,
  closedBy: posShifts.closedBy,
  status: posShifts.status,
  openingCashIdr: posShifts.openingCashIdr,
  expectedCashIdr: posShifts.expectedCashIdr,
  actualCashIdr: posShifts.actualCashIdr,
  varianceIdr: posShifts.varianceIdr,
  notes: posShifts.notes,
  openedAt: posShifts.openedAt,
  closedAt: posShifts.closedAt
}

export async function listShiftsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    status?: PosShiftStatus
    openedBy?: string
    cursorOpenedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [eq(posShifts.workspaceId, params.workspaceId), isNull(posShifts.deletedAt)]
  if (params.openedBy) {
    conditions.push(eq(posShifts.openedBy, params.openedBy))
  }
  if (params.status) {
    conditions.push(eq(posShifts.status, params.status))
  }
  if (params.cursorOpenedAt && params.cursorId) {
    const f = or(
      lt(posShifts.openedAt, params.cursorOpenedAt),
      and(eq(posShifts.openedAt, params.cursorOpenedAt), lt(posShifts.id, params.cursorId))
    )
    if (f) {
      conditions.push(f)
    }
  }
  return db
    .select(SHIFT_FIELDS)
    .from(posShifts)
    .where(and(...conditions))
    .orderBy(desc(posShifts.openedAt), desc(posShifts.id))
    .limit(params.limit + 1)
}

export async function findShiftById(db: AppDatabase, workspaceId: string, shiftId: string) {
  const rows = await db
    .select(SHIFT_FIELDS)
    .from(posShifts)
    .where(
      and(
        eq(posShifts.id, shiftId),
        eq(posShifts.workspaceId, workspaceId),
        isNull(posShifts.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findOpenShiftForActor(db: AppDatabase, workspaceId: string, userId: string) {
  const rows = await db
    .select(SHIFT_FIELDS)
    .from(posShifts)
    .where(
      and(
        eq(posShifts.workspaceId, workspaceId),
        eq(posShifts.openedBy, userId),
        eq(posShifts.status, 'open'),
        isNull(posShifts.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function sumShiftCashSales(
  db: AppDatabase,
  workspaceId: string,
  shiftId: string
): Promise<number> {
  const rows = await db
    .select({ total: sql<number>`COALESCE(SUM(${posTransactions.totalIdr}), 0)` })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.shiftId, shiftId),
        eq(posTransactions.paymentMethod, 'cash'),
        eq(posTransactions.status, 'completed'),
        isNull(posTransactions.deletedAt)
      )
    )
  return Number(rows[0]?.total ?? 0)
}

export async function sumShiftCashflowDelta(
  db: AppDatabase,
  workspaceId: string,
  shiftId: string
): Promise<number> {
  const rows = await db
    .select({
      delta: sql<number>`COALESCE(SUM(CASE WHEN ${cashflowEntries.entryType} = 'other_income' THEN ${cashflowEntries.amountIdr} ELSE -${cashflowEntries.amountIdr} END), 0)`
    })
    .from(cashflowEntries)
    .where(
      and(
        eq(cashflowEntries.workspaceId, workspaceId),
        eq(cashflowEntries.shiftId, shiftId),
        isNull(cashflowEntries.deletedAt)
      )
    )
  return Number(rows[0]?.delta ?? 0)
}

export async function openShiftBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    actorId: string
    actorRole: string
    openingCashIdr: number
    notes: string | null
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(posShifts).values({
      id: params.id,
      workspaceId: params.workspaceId,
      openedBy: params.actorId,
      status: 'open',
      openingCashIdr: params.openingCashIdr,
      notes: params.notes,
      openedAt: params.now,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'pos_shift_opened',
      entityType: 'pos_shift',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

function buildCloseShiftGuard(db: AppDatabase, workspaceId: string, shiftId: string) {
  return db.insert(posShifts).select(
    db
      .select()
      .from(posShifts)
      .where(
        and(
          eq(posShifts.id, shiftId),
          eq(posShifts.workspaceId, workspaceId),
          ne(posShifts.status, 'open')
        )
      )
  )
}

export async function closeShiftBatch(
  db: AppDatabase,
  params: {
    shiftId: string
    workspaceId: string
    actorId: string
    actorRole: string
    expectedCashIdr: number
    actualCashIdr: number
    varianceIdr: number
    notes: string | null
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    buildCloseShiftGuard(db, params.workspaceId, params.shiftId),
    db
      .update(posShifts)
      .set({
        status: 'closed',
        closedBy: params.actorId,
        expectedCashIdr: params.expectedCashIdr,
        actualCashIdr: params.actualCashIdr,
        varianceIdr: params.varianceIdr,
        ...(params.notes !== null ? { notes: params.notes } : {}),
        closedAt: params.now,
        updatedAt: params.now
      })
      .where(
        and(
          eq(posShifts.id, params.shiftId),
          eq(posShifts.workspaceId, params.workspaceId),
          eq(posShifts.status, 'open')
        )
      ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'pos_shift_closed',
      entityType: 'pos_shift',
      entityId: params.shiftId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: JSON.stringify({
        expectedCashIdr: params.expectedCashIdr,
        actualCashIdr: params.actualCashIdr,
        varianceIdr: params.varianceIdr
      }),
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function findNextQueueNumber(
  db: AppDatabase,
  workspaceId: string,
  businessDate: string
): Promise<number> {
  const rows = await db
    .select({ maxQueue: sql<number>`COALESCE(MAX(${posTransactions.queueNumber}), 0)` })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.businessDate, businessDate),
        isNull(posTransactions.deletedAt)
      )
    )
  return Number(rows[0]?.maxQueue ?? 0) + 1
}
