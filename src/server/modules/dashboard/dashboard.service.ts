import 'server-only'
import { formatBusinessDate, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { hasPermission } from '@/shared/permissions'
import {
  countCompletedTransactions,
  countLowStockProducts,
  countPendingApprovals,
  findWorkspaceTimezone,
  hasOpenShift,
  hasRunningAgentScan,
  hasWorkspaceBeenScanned,
  sumRevenueOnDate
} from './dashboard.repository'
import type { TodaySummaryDto } from './dashboard.types'

const DAY_MS = 86_400_000

export function startOfBusinessDay(now: Date, timezone: string): Date {
  const [hour, minute, second] = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  })
    .format(now)
    .split(':')
    .map(Number)
  const elapsedMs = (hour * 3600 + minute * 60 + second) * 1000 + now.getMilliseconds()
  return new Date(now.getTime() - elapsedMs)
}

export async function getTodaySummary(
  actor: AuthActor,
  bindings: RuntimeBindings,
  now = new Date()
): Promise<TodaySummaryDto> {
  const { workspaceId, effectivePermissions } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const timezone = (await findWorkspaceTimezone(db, workspaceId)) ?? 'Asia/Jakarta'
  const businessDate = formatBusinessDate(now, timezone)
  const dayStart = startOfBusinessDay(now, timezone)
  const dayEnd = new Date(dayStart.getTime() + DAY_MS)
  const canReadSales = hasPermission(effectivePermissions, 'forecast:read')

  const canReadAi = hasPermission(effectivePermissions, 'ai:read')

  const [
    revenueIdr,
    transactionCount,
    openShift,
    pendingApprovalCount,
    lowStockCount,
    hasBeenScanned,
    hasRunningScan
  ] = await Promise.all([
    canReadSales ? sumRevenueOnDate(db, workspaceId, businessDate) : null,
    canReadSales ? countCompletedTransactions(db, workspaceId, dayStart, dayEnd) : null,
    hasPermission(effectivePermissions, 'pos:shift') ? hasOpenShift(db, workspaceId) : null,
    canReadAi ? countPendingApprovals(db, workspaceId) : null,
    hasPermission(effectivePermissions, 'products:read')
      ? countLowStockProducts(db, workspaceId)
      : null,
    canReadAi ? hasWorkspaceBeenScanned(db, workspaceId) : null,
    canReadAi ? hasRunningAgentScan(db, workspaceId, now) : null
  ])
  return {
    businessDate,
    revenueIdr,
    transactionCount,
    hasOpenShift: openShift,
    pendingApprovalCount,
    lowStockCount,
    hasBeenScanned,
    hasRunningScan
  }
}
