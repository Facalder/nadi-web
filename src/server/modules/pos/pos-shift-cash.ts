import 'server-only'
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { cashflowEntries, posShifts, posTransactions } from '@/server/db/schema'

export function buildOpenShiftGuard(db: AppDatabase, workspaceId: string, shiftId: string) {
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

export function shiftExpectedCashSql(db: AppDatabase, workspaceId: string, shiftId: string) {
  const txTotal = sql<number>`COALESCE(SUM(${posTransactions.totalIdr}), 0)`
  const cashSales = db
    .select({ total: txTotal })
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
  const refunds = db
    .select({ total: txTotal })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.refundShiftId, shiftId),
        isNull(posTransactions.deletedAt)
      )
    )
  const cashflowDelta = db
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
  return sql<number>`(${posShifts.openingCashIdr} + ${cashSales} + ${cashflowDelta} - ${refunds})`
}

export async function findShiftExpectedCash(
  db: AppDatabase,
  workspaceId: string,
  shiftId: string
): Promise<number> {
  const rows = await db
    .select({ expected: shiftExpectedCashSql(db, workspaceId, shiftId) })
    .from(posShifts)
    .where(and(eq(posShifts.id, shiftId), eq(posShifts.workspaceId, workspaceId)))
    .limit(1)
  return Number(rows[0]?.expected ?? 0)
}
