import 'server-only'
import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, posShifts, posTransactions, workspaceAiPolicies } from '@/server/db/schema'
import type { PosShiftStatus } from '@/shared/enums'
import { buildOpenShiftGuard, shiftExpectedCashSql } from './pos-shift-cash'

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

export async function closeShiftBatch(
  db: AppDatabase,
  params: {
    shiftId: string
    workspaceId: string
    actorId: string
    actorRole: string
    actualCashIdr: number | null
    notes: string | null
    requestId?: string
    now: Date
  }
): Promise<void> {
  const expected = shiftExpectedCashSql(db, params.workspaceId, params.shiftId)
  await db.batch([
    buildOpenShiftGuard(db, params.workspaceId, params.shiftId),
    db
      .update(posShifts)
      .set({
        status: 'closed',
        closedBy: params.actorId,
        expectedCashIdr: expected,
        actualCashIdr: params.actualCashIdr,
        varianceIdr: sql`${params.actualCashIdr} - ${expected}`,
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
      humanDiffJson: sql`(SELECT json_object('expectedCashIdr', expected_cash_idr, 'actualCashIdr', actual_cash_idr, 'varianceIdr', variance_idr) FROM pos_shifts WHERE id = ${params.shiftId})`,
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
