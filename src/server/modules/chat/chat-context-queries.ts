import 'server-only'
import { and, count, desc, eq, gte, isNull, sum } from 'drizzle-orm'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  businessCalendarEvents,
  cashflowEntries,
  customers,
  dailySalesRollups,
  workspaceRoles
} from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { hasPermission, type Permission } from '@/shared/permissions'

const REJECTED_MENU_WINDOW_MS = 7 * 86_400_000

export async function loadRevenueTotals(
  db: AppDatabase,
  workspaceId: string,
  timezone: string,
  now: Date
) {
  const today = formatBusinessDate(now, timezone)
  const weekStart = addDaysToDateKey(today, -6)
  const [todayRows, weekRows] = await Promise.all([
    db
      .select({ total: sum(dailySalesRollups.netRevenueIdr).mapWith(Number) })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          eq(dailySalesRollups.businessDate, today)
        )
      ),
    db
      .select({ total: sum(dailySalesRollups.netRevenueIdr).mapWith(Number) })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, weekStart)
        )
      )
  ])
  return {
    revenueTodayIdr: todayRows[0]?.total ?? 0,
    revenue7dIdr: weekRows[0]?.total ?? 0
  }
}

export async function loadModuleSummaries(
  db: AppDatabase,
  workspaceId: string,
  permissions: readonly Permission[],
  now: Date
) {
  const canRoles = hasPermission(permissions, 'roles:read')
  const canCustomers = hasPermission(permissions, 'customers:read')
  const canCashflow = hasPermission(permissions, 'cashflow:read')
  const canSales = hasPermission(permissions, 'forecast:read')
  const canAi = hasPermission(permissions, 'ai:read')
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000)
  const todayIso = now.toISOString().slice(0, 10)
  const [roleRows, customerRows, expenseRows, eventRows, pendingRows] = await Promise.all([
    canRoles
      ? db
          .select({ name: workspaceRoles.name })
          .from(workspaceRoles)
          .where(and(eq(workspaceRoles.workspaceId, workspaceId), isNull(workspaceRoles.deletedAt)))
          .limit(20)
      : Promise.resolve([]),
    canCustomers
      ? db
          .select({ total: count().mapWith(Number) })
          .from(customers)
          .where(and(eq(customers.workspaceId, workspaceId), isNull(customers.deletedAt)))
      : Promise.resolve([]),
    canCashflow
      ? db
          .select({ total: sum(cashflowEntries.amountIdr).mapWith(Number) })
          .from(cashflowEntries)
          .where(
            and(
              eq(cashflowEntries.workspaceId, workspaceId),
              eq(cashflowEntries.entryType, 'expense'),
              gte(cashflowEntries.occurredAt, weekAgo),
              isNull(cashflowEntries.deletedAt)
            )
          )
      : Promise.resolve([]),
    canSales
      ? db
          .select({
            eventDate: businessCalendarEvents.eventDate,
            title: businessCalendarEvents.title
          })
          .from(businessCalendarEvents)
          .where(
            and(
              eq(businessCalendarEvents.workspaceId, workspaceId),
              gte(businessCalendarEvents.eventDate, todayIso),
              isNull(businessCalendarEvents.deletedAt)
            )
          )
          .limit(5)
      : Promise.resolve([]),
    canAi
      ? db
          .select({
            title: aiActionProposals.title,
            dedupeKey: aiActionProposals.dedupeKey,
            actionType: aiActionProposals.actionType
          })
          .from(aiActionProposals)
          .where(
            and(
              eq(aiActionProposals.workspaceId, workspaceId),
              eq(aiActionProposals.status, 'pending_approval'),
              isNull(aiActionProposals.deletedAt)
            )
          )
          .orderBy(desc(aiActionProposals.createdAt))
          .limit(20)
      : Promise.resolve([])
  ])
  return {
    roleNames: roleRows.map((row) => row.name),
    customerCount: canCustomers ? (customerRows[0]?.total ?? 0) : null,
    expense7dIdr: canCashflow ? (expenseRows[0]?.total ?? 0) : null,
    upcomingEvents: eventRows,
    pendingProposals: pendingRows
  }
}

export async function loadTopSellerIds(
  db: AppDatabase,
  workspaceId: string,
  timezone: string,
  now: Date
): Promise<string[]> {
  const since = addDaysToDateKey(formatBusinessDate(now, timezone), -6)
  const rows = await db
    .select({ productId: dailySalesRollups.productId })
    .from(dailySalesRollups)
    .where(
      and(
        eq(dailySalesRollups.workspaceId, workspaceId),
        gte(dailySalesRollups.businessDate, since)
      )
    )
    .groupBy(dailySalesRollups.productId)
    .orderBy(desc(sum(dailySalesRollups.unitsSold)))
    .limit(10)
  return rows.map((row) => row.productId)
}

export async function loadRejectedMenus(
  db: AppDatabase,
  workspaceId: string,
  now: Date
): Promise<string[]> {
  const rows = await db
    .select({ title: aiActionProposals.title })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.status, 'rejected'),
        eq(aiActionProposals.actionType, 'starter_data_seed'),
        gte(aiActionProposals.decidedAt, new Date(now.getTime() - REJECTED_MENU_WINDOW_MS))
      )
    )
    .orderBy(desc(aiActionProposals.decidedAt))
    .limit(10)
  return rows.map((row) => row.title).filter((title) => !title.startsWith('Lengkapi resep:'))
}
