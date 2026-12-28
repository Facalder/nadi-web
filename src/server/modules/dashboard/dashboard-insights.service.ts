import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  formatBusinessDate,
  requireActiveWorkspace,
  requireDb,
  utcOffsetMs
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { daysInRange, type SalesInsightQuery } from '@/shared/insight-filters'
import {
  findMenuName,
  hasAnyRollup,
  listDailySales,
  listHourlySales,
  listSoldCategories,
  listTopMenus
} from './dashboard-insights.repository'
import type { DailySalesDto, HourlySalesDto, SalesInsightDto } from './dashboard-insights.types'
import { findWorkspaceTimezone } from './dashboard.repository'

const DEFAULT_DAYS = 7
const TOP_MENU_LIMIT = 8

function resolveRange(query: SalesInsightQuery, today: string) {
  if (query.from && query.to) {
    const to = query.to > today ? today : query.to
    return { from: query.from > to ? to : query.from, to }
  }
  return { from: addDaysToDateKey(today, 1 - (query.days ?? DEFAULT_DAYS)), to: today }
}

function fillDays(rows: DailySalesDto[], from: string, to: string): DailySalesDto[] {
  const byDate = new Map(rows.map((row) => [row.date, row]))
  return Array.from({ length: daysInRange(from, to) }, (_, index) => {
    const date = addDaysToDateKey(from, index)
    return byDate.get(date) ?? { date, revenueIdr: 0, units: 0 }
  })
}

function total(rows: DailySalesDto[], key: 'revenueIdr' | 'units'): number {
  return rows.reduce((sumSoFar, row) => sumSoFar + row[key], 0)
}

function summarizeHours(rows: Array<{ date: string; hour: number; transactions: number }>) {
  const cells = new Map<string, HourlySalesDto>()
  const dates = new Map<string, number>()
  for (const row of rows) {
    const weekday = new Date(`${row.date}T12:00:00Z`).getUTCDay()
    dates.set(row.date, weekday)
    const key = `${weekday}-${row.hour}`
    const cell = cells.get(key) ?? { weekday, hour: row.hour, transactions: 0 }
    cells.set(key, { ...cell, transactions: cell.transactions + row.transactions })
  }
  const activeDays = Array.from({ length: 7 }, () => 0)
  for (const weekday of dates.values()) activeDays[weekday] += 1
  const hourly = [...cells.values()].sort((a, b) => a.weekday - b.weekday || a.hour - b.hour)
  return { hourly, activeDays }
}

export async function getSalesInsights(
  actor: AuthActor,
  query: SalesInsightQuery,
  bindings: RuntimeBindings,
  now = new Date()
): Promise<SalesInsightDto> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const timezone = (await findWorkspaceTimezone(db, workspaceId)) ?? 'Asia/Jakarta'
  const today = formatBusinessDate(now, timezone)
  const filters = { category: query.category, productId: query.productId }
  const selectedMenu = query.productId
    ? await findMenuName(db, workspaceId, query.productId)
    : undefined
  if (query.productId && !selectedMenu) throw new NotFoundError('Menu tidak ditemukan')

  const range = resolveRange(query, today)
  const completedTo = range.to >= today ? addDaysToDateKey(today, -1) : range.to
  const completedDays = Math.max(0, daysInRange(range.from, completedTo))
  const shift = Math.ceil(daysInRange(range.from, range.to) / 7) * 7
  const previous = {
    from: addDaysToDateKey(range.from, -shift),
    to: addDaysToDateKey(completedTo, -shift)
  }
  const offsetMs = utcOffsetMs(now, timezone)
  const midnight = (dateKey: string) => new Date(Date.parse(`${dateKey}T00:00:00Z`) - offsetMs)

  const [rows, previousRows, topMenus, hours, categories, recent, hasAnySales] = await Promise.all([
    listDailySales(db, workspaceId, range, filters),
    listDailySales(db, workspaceId, previous, filters),
    listTopMenus(db, workspaceId, range, query.category, TOP_MENU_LIMIT),
    listHourlySales(
      db,
      workspaceId,
      {
        since: midnight(range.from),
        until: midnight(addDaysToDateKey(range.to, 1)),
        offsetSeconds: offsetMs / 1000
      },
      filters
    ),
    listSoldCategories(db, workspaceId),
    listDailySales(db, workspaceId, { from: addDaysToDateKey(today, -6), to: today }),
    hasAnyRollup(db, workspaceId)
  ])
  const daily = fillDays(rows, range.from, range.to)
  const completed = daily.filter((day) => day.date <= completedTo)

  return {
    range: { ...range, today },
    daily,
    comparison: {
      days: completedDays,
      currentIdr: total(completed, 'revenueIdr'),
      previousIdr: total(previousRows, 'revenueIdr'),
      currentUnits: total(completed, 'units'),
      previousUnits: total(previousRows, 'units')
    },
    topMenus: topMenus.map(({ cogsIdr, ...menu }) => ({
      ...menu,
      grossProfitIdr: cogsIdr > 0 ? menu.revenueIdr - cogsIdr : null
    })),
    ...summarizeHours(hours),
    categories,
    selectedMenu: selectedMenu ?? null,
    lastSevenDaysRevenueIdr: total(recent, 'revenueIdr'),
    hasAnySales
  }
}
