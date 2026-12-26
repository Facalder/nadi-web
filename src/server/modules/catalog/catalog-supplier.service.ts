import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  buildLikePattern,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { mapSupplierDto } from './catalog-mappers'
import {
  createSupplierBatch,
  findSupplierById,
  listSuppliersCursor,
  softDeleteSupplierBatch,
  updateSupplierBatch
} from './catalog-supplier-queries'
import type {
  CreateSupplierInput,
  ListCursorQuery,
  SupplierDto,
  UpdateSupplierInput
} from './catalog.types'

export async function listWorkspaceSuppliers(
  actor: AuthActor,
  query: ListCursorQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<SupplierDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listSuppliersCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    likePattern: buildLikePattern(query.q),
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return { ...page, items: page.items.map(mapSupplierDto) }
}

export async function createWorkspaceSupplier(
  actor: AuthActor,
  input: CreateSupplierInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<SupplierDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const supplierId = crypto.randomUUID()
  await createSupplierBatch(db, {
    id: supplierId,
    workspaceId: workspace.workspaceId,
    name: input.name.trim(),
    contactName: input.contactName?.trim() || null,
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    leadTimeDays: input.leadTimeDays ?? 2,
    notes: input.notes?.trim() || null,
    address: input.address?.trim() || null,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  const created = await findSupplierById(db, workspace.workspaceId, supplierId)
  if (!created) {
    throw new NotFoundError('Pemasok tidak ditemukan')
  }
  return mapSupplierDto(created)
}

export async function updateWorkspaceSupplier(
  actor: AuthActor,
  supplierId: string,
  input: UpdateSupplierInput,
  bindings: RuntimeBindings
): Promise<SupplierDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!(await findSupplierById(db, workspace.workspaceId, supplierId))) {
    throw new NotFoundError('Pemasok tidak ditemukan')
  }
  await updateSupplierBatch(db, {
    supplierId,
    workspaceId: workspace.workspaceId,
    updates: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.contactName !== undefined
        ? { contactName: input.contactName?.trim() || null }
        : {}),
      ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
      ...(input.email !== undefined ? { email: input.email?.trim().toLowerCase() || null } : {}),
      ...(input.leadTimeDays !== undefined ? { leadTimeDays: input.leadTimeDays } : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      ...(input.address !== undefined ? { address: input.address?.trim() || null } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {})
    },
    now: new Date()
  })
  const updated = await findSupplierById(db, workspace.workspaceId, supplierId)
  if (!updated) {
    throw new NotFoundError('Pemasok tidak ditemukan')
  }
  return mapSupplierDto(updated)
}

export async function deleteWorkspaceSupplier(
  actor: AuthActor,
  supplierId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; supplierId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findSupplierById(db, workspace.workspaceId, supplierId)
  if (!existing) {
    throw new NotFoundError('Pemasok tidak ditemukan')
  }
  const now = new Date()
  await softDeleteSupplierBatch(db, {
    supplierId,
    workspaceId: workspace.workspaceId,
    displayName: existing.name,
    snapshotJson: JSON.stringify({ id: existing.id, name: existing.name }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  return { deleted: true, supplierId }
}
