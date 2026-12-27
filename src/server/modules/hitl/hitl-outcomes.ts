import 'server-only'
import { and, eq, gte, isNull, or } from 'drizzle-orm'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  businessCalendarEvents,
  dailySalesRollups,
  stockMovements
} from '@/server/db/schema'
import { addDaysToDateKey, eventsOnDate } from '@/shared/calendar-dates'
import { formatIdr, formatNumberId } from '@/shared/format'
import type { ProposalOutcomeDto } from './hitl.types'

const DAY_MS = 86_400_000
const OUTCOME_ACTION_TYPES = new Set([
  'price_change_apply',
  'promo_activate',
  'promo_draft',
  'bundle_draft',
  'po_issue',
  'po_draft'
])

function measureSingleOutcome(
  row: typeof aiActionProposals.$inferSelect,
  rollups: ReadonlyArray<{
    businessDate: string
    productId: string
    unitsSold: number
    netRevenueIdr: number
  }>,
  calendarEvents: ReadonlyArray<{
    eventDate: string
    title: string
    eventCategory: string
    impactWeightBps: number
    isRecurringMonthly: boolean
  }>,
  stockZeroRows: ReadonlyArray<{ productId: string; qtyAfter: number; createdAt: Date }>,
  now: Date
): ProposalOutcomeDto {
  const execAt = row.executedAt!
  const execDate = formatBusinessDate(execAt, 'Asia/Jakarta')
  const daysElapsed = Math.floor((now.getTime() - execAt.getTime()) / DAY_MS)
  if (daysElapsed < 7) {
    return {
      proposalId: row.id,
      title: row.title,
      actionType: row.actionType,
      executedAt: execAt.toISOString(),
      status: 'waiting',
      summary: `Menunggu 7 hari untuk mengukur perubahan (${daysElapsed}/7 hari).`,
      beforeValue: null,
      afterValue: null,
      unitLabel: '',
      calendarNote: null
    }
  }

  if (row.actionType === 'po_issue' || row.actionType === 'po_draft') {
    const productId = row.maskedEvidenceRefsJson.match(/product:([a-f0-9-]+)/i)?.[1] ?? null
    const windowEnd = execAt.getTime() + 7 * DAY_MS
    const hitZero = productId
      ? stockZeroRows.some(
          (m) =>
            m.productId === productId &&
            m.qtyAfter <= 0 &&
            m.createdAt.getTime() >= execAt.getTime() &&
            m.createdAt.getTime() <= windowEnd
        )
      : false
    return {
      proposalId: row.id,
      title: row.title,
      actionType: row.actionType,
      executedAt: execAt.toISOString(),
      status: 'measured',
      summary: hitZero
        ? 'Perubahan setelah saran: stok sempat menyentuh 0 dalam 7 hari sesudah belanja.'
        : 'Perubahan setelah saran: tidak terjadi kehabisan stok dalam 7 hari sesudah belanja.',
      beforeValue: null,
      afterValue: hitZero ? 0 : 1,
      unitLabel: hitZero ? 'sempat habis' : 'aman',
      calendarNote: null
    }
  }

  const beforeStart = addDaysToDateKey(execDate, -7)
  const afterEnd = addDaysToDateKey(execDate, 7)
  const targetProductId = row.actionType === 'price_change_apply' ? row.targetEntityId : null
  const matchingRollups = targetProductId
    ? rollups.filter((r) => r.productId === targetProductId)
    : rollups
  const beforeTotal = matchingRollups
    .filter((r) => r.businessDate >= beforeStart && r.businessDate < execDate)
    .reduce((sum, r) => sum + (targetProductId ? r.unitsSold : r.netRevenueIdr), 0)
  const afterTotal = matchingRollups
    .filter((r) => r.businessDate >= execDate && r.businessDate < afterEnd)
    .reduce((sum, r) => sum + (targetProductId ? r.unitsSold : r.netRevenueIdr), 0)

  const eventsInWindow: string[] = []
  for (let d = 0; d < 7; d += 1) {
    for (const ev of eventsOnDate([...calendarEvents], addDaysToDateKey(execDate, d))) {
      if (!eventsInWindow.includes(ev.title)) eventsInWindow.push(ev.title)
    }
  }
  const calendarNote =
    eventsInWindow.length > 0
      ? `Mencakup momen kalender: ${eventsInWindow.slice(0, 2).join(', ')}.`
      : null
  const delta = afterTotal - beforeTotal
  const sign = delta > 0 ? '+' : ''
  const summary = targetProductId
    ? `Perubahan setelah saran: ${formatNumberId(beforeTotal)} -> ${formatNumberId(afterTotal)} unit (${sign}${formatNumberId(delta)} unit dalam 7 hari).`
    : `Perubahan setelah saran: omzet 7 hari ${formatIdr(beforeTotal)} -> ${formatIdr(afterTotal)} (${sign}${formatIdr(delta)}).`

  return {
    proposalId: row.id,
    title: row.title,
    actionType: row.actionType,
    executedAt: execAt.toISOString(),
    status: 'measured',
    summary,
    beforeValue: beforeTotal,
    afterValue: afterTotal,
    unitLabel: targetProductId ? 'unit' : 'IDR',
    calendarNote
  }
}

export async function computeProposalOutcomes(
  db: AppDatabase,
  workspaceId: string,
  executed: ReadonlyArray<typeof aiActionProposals.$inferSelect>,
  now: Date
): Promise<ProposalOutcomeDto[]> {
  const candidates = executed
    .filter((row) => row.executedAt && OUTCOME_ACTION_TYPES.has(row.actionType))
    .slice(0, 8)
  if (candidates.length === 0) return []

  const oldest = addDaysToDateKey(formatBusinessDate(now, 'Asia/Jakarta'), -45)
  const [rollups, calendarEvents, stockZeroRows] = await Promise.all([
    db
      .select({
        businessDate: dailySalesRollups.businessDate,
        productId: dailySalesRollups.productId,
        unitsSold: dailySalesRollups.unitsSold,
        netRevenueIdr: dailySalesRollups.netRevenueIdr
      })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, oldest)
        )
      ),
    db
      .select({
        eventDate: businessCalendarEvents.eventDate,
        title: businessCalendarEvents.title,
        eventCategory: businessCalendarEvents.eventCategory,
        impactWeightBps: businessCalendarEvents.impactWeightBps,
        isRecurringMonthly: businessCalendarEvents.isRecurringMonthly
      })
      .from(businessCalendarEvents)
      .where(
        and(
          or(
            isNull(businessCalendarEvents.workspaceId),
            eq(businessCalendarEvents.workspaceId, workspaceId)
          ),
          isNull(businessCalendarEvents.deletedAt)
        )
      ),
    db
      .select({
        productId: stockMovements.productId,
        qtyAfter: stockMovements.qtyAfter,
        createdAt: stockMovements.createdAt
      })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.workspaceId, workspaceId),
          gte(stockMovements.createdAt, new Date(now.getTime() - 45 * DAY_MS))
        )
      )
      .limit(1000)
  ])

  return candidates.map((row) =>
    measureSingleOutcome(row, rollups, calendarEvents, stockZeroRows, now)
  )
}
