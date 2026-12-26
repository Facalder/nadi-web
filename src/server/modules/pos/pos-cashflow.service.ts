import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import type { CashflowSummaryPeriod } from '@/shared/enums'
import {
  createCashflowBatch,
  findCashflowById,
  findCashflowWorkspaceTimezone,
  listCashflowCursor,
  queryCashflowSummaryTotals,
  softDeleteCashflowBatch
} from './pos-cashflow-mutations'
import { mapCashflowDto } from './pos-mappers'
import { findShiftById } from './pos-shift-queries'
import type {
  CashflowEntryDto,
  CashflowSummaryDto,
  CreateCashflowInput,
  ListCashflowQuery
} from './pos.types'

const DAY_MS = 86_400_000

function resolvePeriodStart(
  period: CashflowSummaryPeriod,
  timezone: string,
  now: Date
): Date | null {
  if (period === 'all') {
    return null
  }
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
  const todayStart = new Date(now.getTime() - elapsedMs)
  if (period === 'today') {
    return todayStart
  }
  const daysBack = period === '7d' ? 6 : 29
  return new Date(todayStart.getTime() - daysBack * DAY_MS)
}

export async function getWorkspaceCashflowSummary(
  actor: AuthActor,
  period: CashflowSummaryPeriod,
  bindings: RuntimeBindings
): Promise<CashflowSummaryDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const timezone = await findCashflowWorkspaceTimezone(db, workspace.workspaceId)
  const since = resolvePeriodStart(period, timezone, new Date())
  const totals = await queryCashflowSummaryTotals(db, workspace.workspaceId, since)
  const totalInflowIdr = totals.posSalesTotalIdr + totals.otherIncomeIdr
  const totalOutflowIdr = totals.expenseIdr
  return {
    period,
    ...totals,
    totalInflowIdr,
    totalOutflowIdr,
    netCashflowIdr: totalInflowIdr - totalOutflowIdr
  }
}

export async function listWorkspaceCashflow(
  actor: AuthActor,
  query: ListCashflowQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<CashflowEntryDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listCashflowCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    entryType: query.entryType,
    category: query.category,
    cursorOccurredAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.occurredAt, id: row.id }))
  return { ...page, items: page.items.map(mapCashflowDto) }
}

export async function createWorkspaceCashflow(
  actor: AuthActor,
  input: CreateCashflowInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<CashflowEntryDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date()
  if (Number.isNaN(occurredAt.getTime())) {
    throw new BadRequestError('Tanggal transaksi kas tidak valid')
  }
  let resolvedShiftId: string | null = null
  if (input.shiftId) {
    const shift = await findShiftById(db, workspace.workspaceId, input.shiftId)
    if (!shift) {
      throw new NotFoundError('Shift kasir tidak ditemukan')
    }
    if (shift.status !== 'open') {
      throw new ConflictError('Shift kasir sudah ditutup sebelumnya', 'SHIFT_ALREADY_CLOSED')
    }
    resolvedShiftId = shift.id
  }
  const entryId = crypto.randomUUID()
  await createCashflowBatch(db, {
    id: entryId,
    workspaceId: workspace.workspaceId,
    entryType: input.entryType,
    category: input.category ?? 'uncategorized',
    description: input.description.trim(),
    amountIdr: input.amountIdr,
    occurredAt,
    shiftId: resolvedShiftId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpModuleCache('pos', bindings)
  const created = await findCashflowById(db, workspace.workspaceId, entryId)
  if (!created) {
    throw new NotFoundError('Catatan kas tidak ditemukan')
  }
  return mapCashflowDto(created)
}

export async function deleteWorkspaceCashflow(
  actor: AuthActor,
  entryId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; entryId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findCashflowById(db, workspace.workspaceId, entryId)
  if (!existing) {
    throw new NotFoundError('Catatan kas tidak ditemukan')
  }
  const now = new Date()
  await softDeleteCashflowBatch(db, {
    entryId,
    workspaceId: workspace.workspaceId,
    displayName: existing.description,
    snapshotJson: JSON.stringify({
      id: existing.id,
      entryType: existing.entryType,
      amountIdr: existing.amountIdr
    }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('pos', bindings)
  return { deleted: true, entryId }
}
