import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  formatBusinessDate,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit,
  utcOffsetMs
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import type { CashflowRangeQuery } from '@/shared/insight-filters'
import type { CashflowWindow } from './pos-cashflow-breakdown.types'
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

export function resolveCashflowWindow(
  query: CashflowRangeQuery,
  timezone: string,
  now: Date
): CashflowWindow {
  const today = formatBusinessDate(now, timezone)
  const offsetMs = utcOffsetMs(now, timezone)
  const midnight = (dateKey: string) => new Date(Date.parse(`${dateKey}T00:00:00Z`) - offsetMs)
  const custom = query.from && query.to ? { from: query.from, to: query.to } : null
  const daysBack = { today: 0, '7d': 6, '30d': 29, all: null }[query.period]
  const sinceDateKey =
    custom?.from ?? (daysBack === null ? null : addDaysToDateKey(today, -daysBack))
  return {
    today,
    offsetMs,
    sinceDateKey,
    untilDateKey: custom?.to ?? null,
    since: sinceDateKey ? midnight(sinceDateKey) : null,
    until: custom ? midnight(addDaysToDateKey(custom.to, 1)) : null
  }
}

export async function getWorkspaceCashflowSummary(
  actor: AuthActor,
  query: CashflowRangeQuery,
  bindings: RuntimeBindings
): Promise<CashflowSummaryDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const timezone = await findCashflowWorkspaceTimezone(db, workspace.workspaceId)
  const window = resolveCashflowWindow(query, timezone, new Date())
  const totals = await queryCashflowSummaryTotals(db, workspace.workspaceId, window)
  const totalInflowIdr = totals.posSalesTotalIdr + totals.otherIncomeIdr
  const totalOutflowIdr = totals.expenseIdr
  const estimatedProfitIdr =
    totals.posSalesTotalIdr - totals.posTaxIdr - totals.cogsIdr - totals.nonRawMaterialExpenseIdr
  return {
    period: window.untilDateKey ? 'custom' : query.period,
    ...totals,
    totalInflowIdr,
    totalOutflowIdr,
    netCashflowIdr: totalInflowIdr - totalOutflowIdr,
    estimatedProfitIdr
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
  return { deleted: true, entryId }
}
