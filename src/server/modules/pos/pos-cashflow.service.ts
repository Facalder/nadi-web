import 'server-only'
import { BadRequestError, NotFoundError } from '@/server/api/errors'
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
import {
  createCashflowBatch,
  findCashflowById,
  listCashflowCursor,
  softDeleteCashflowBatch
} from './pos-cashflow-mutations'
import { mapCashflowDto } from './pos-mappers'
import type { CashflowEntryDto, CreateCashflowInput, ListCashflowQuery } from './pos.types'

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
  const entryId = crypto.randomUUID()
  await createCashflowBatch(db, {
    id: entryId,
    workspaceId: workspace.workspaceId,
    entryType: input.entryType,
    category: input.category ?? 'uncategorized',
    description: input.description.trim(),
    amountIdr: input.amountIdr,
    occurredAt,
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
