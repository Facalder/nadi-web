import 'server-only'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { addDaysToDateKey, shiftMonthKey } from '@/shared/calendar-dates'
import { daysInRange, type CashflowBreakdownQuery } from '@/shared/insight-filters'
import {
  listEntryFlow,
  listExpenseByCategory,
  listSalesByPaymentMethod,
  listSalesFlow
} from './pos-cashflow-breakdown.repository'
import type { CashflowBreakdownDto, CashflowFlowDto } from './pos-cashflow-breakdown.types'
import { findCashflowWorkspaceTimezone } from './pos-cashflow-mutations'
import { resolveCashflowWindow } from './pos-cashflow.service'

const MONTHS_SHOWN = 12

function monthKeys(today: string): string[] {
  return Array.from(
    { length: MONTHS_SHOWN },
    (_, index) => `${shiftMonthKey(today.slice(0, 7), index + 1 - MONTHS_SHOWN)}-01`
  )
}

function dayKeys(from: string, to: string): string[] {
  return Array.from({ length: daysInRange(from, to) }, (_, index) => addDaysToDateKey(from, index))
}

function buildFlow(
  keys: string[],
  sales: Array<{ date: string; inflowIdr: number }>,
  entries: Array<{ date: string; entryType: string; amountIdr: number }>
): CashflowFlowDto[] {
  const flow = new Map(keys.map((date) => [date, { date, inflowIdr: 0, outflowIdr: 0 }]))
  const bucket = (date: string) => {
    const found = flow.get(date) ?? { date, inflowIdr: 0, outflowIdr: 0 }
    flow.set(date, found)
    return found
  }
  for (const row of sales) bucket(row.date).inflowIdr += row.inflowIdr
  for (const row of entries) {
    const target = bucket(row.date)
    if (row.entryType === 'expense') target.outflowIdr += row.amountIdr
    else target.inflowIdr += row.amountIdr
  }
  return [...flow.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export async function getWorkspaceCashflowBreakdown(
  actor: AuthActor,
  query: CashflowBreakdownQuery,
  bindings: RuntimeBindings
): Promise<CashflowBreakdownDto> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const timezone = await findCashflowWorkspaceTimezone(db, workspaceId)
  const window = resolveCashflowWindow(query, timezone, new Date())
  const granularity = window.sinceDateKey ? 'day' : 'month'
  const keys = window.sinceDateKey
    ? dayKeys(window.sinceDateKey, window.untilDateKey ?? window.today)
    : monthKeys(window.today)
  const flowWindow = window.since
    ? window
    : { ...window, since: new Date(Date.parse(`${keys[0]}T00:00:00Z`) - window.offsetMs) }

  const [sales, entries, expenseByCategory, salesByPaymentMethod] = await Promise.all([
    query.category
      ? []
      : listSalesFlow(db, workspaceId, flowWindow, granularity, query.paymentMethod),
    query.paymentMethod
      ? []
      : listEntryFlow(db, workspaceId, flowWindow, granularity, query.category),
    listExpenseByCategory(db, workspaceId, window),
    listSalesByPaymentMethod(db, workspaceId, window)
  ])
  const flow = buildFlow(keys, sales, entries)

  return {
    range: { from: keys[0], to: flow.at(-1)?.date ?? window.today, today: window.today },
    granularity,
    flow,
    expenseByCategory,
    salesByPaymentMethod
  }
}
