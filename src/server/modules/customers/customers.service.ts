import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  buildLikePattern,
  bumpModuleCache,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { normalizePhoneNumber } from '@/shared/phone'
import {
  createCustomerBatch,
  findCustomerById,
  findCustomerByMaskCode,
  findCustomerByPhone,
  listCustomersCursor,
  listMaskedCustomersCursor,
  softDeleteCustomerBatch,
  updateCustomerBatch
} from './customers.repository'
import type {
  CreateCustomerInput,
  CustomerDto,
  CustomerMaskedDto,
  ListCustomersQuery,
  UpdateCustomerInput
} from './customers.types'

type CustomerRow = NonNullable<Awaited<ReturnType<typeof findCustomerById>>>

function mapCustomerDto(row: CustomerRow): CustomerDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    maskCode: row.maskCode,
    fullName: row.fullName,
    phone: row.phone,
    email: row.email,
    address: row.address,
    segmentTag: row.segmentTag,
    totalOrdersCount: row.totalOrdersCount,
    totalSpentIdr: row.totalSpentIdr,
    lastTransactionAt: row.lastTransactionAt?.toISOString() ?? null,
    doNotContact: row.doNotContact,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

function normalizeOptionalText(raw: string | null | undefined): string | null | undefined {
  if (raw === undefined) {
    return undefined
  }
  const trimmed = raw?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

async function generateUniqueMaskCode(db: AppDatabase, workspaceId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `PLG-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
    if (!(await findCustomerByMaskCode(db, workspaceId, candidate))) {
      return candidate
    }
  }
  return `PLG-${crypto.randomUUID().slice(0, 10).toUpperCase()}`
}

export async function listWorkspaceCustomers(
  actor: AuthActor,
  query: ListCustomersQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<CustomerDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const normalizedPhoneQuery = query.q ? normalizePhoneNumber(query.q) : null
  const rows = await listCustomersCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    likePattern: buildLikePattern(query.q),
    phoneLikePattern: buildLikePattern(normalizedPhoneQuery ?? undefined),
    segmentTag: query.segmentTag,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return { ...page, items: page.items.map(mapCustomerDto) }
}

export async function listMaskedWorkspaceCustomers(
  actor: AuthActor,
  query: ListCustomersQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<CustomerMaskedDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listMaskedCustomersCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    segmentTag: query.segmentTag,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return {
    ...page,
    items: page.items.map((row) => ({
      id: row.id,
      maskCode: row.maskCode,
      segmentTag: row.segmentTag,
      totalOrdersCount: row.totalOrdersCount,
      totalSpentIdr: row.totalSpentIdr,
      lastTransactionAt: row.lastTransactionAt?.toISOString() ?? null
    }))
  }
}

export async function getWorkspaceCustomer(
  actor: AuthActor,
  customerId: string,
  bindings: RuntimeBindings
): Promise<CustomerDto> {
  const workspace = requireActiveWorkspace(actor)
  const row = await findCustomerById(requireDb(bindings), workspace.workspaceId, customerId)
  if (!row) {
    throw new NotFoundError('Pelanggan tidak ditemukan')
  }
  return mapCustomerDto(row)
}

export async function createWorkspaceCustomer(
  actor: AuthActor,
  input: CreateCustomerInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<CustomerDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const phone = normalizePhoneNumber(input.phone)
  if (!phone) {
    throw new BadRequestError('Nomor WA/HP pelanggan wajib diisi', 'CUSTOMER_PHONE_REQUIRED')
  }
  if (await findCustomerByPhone(db, workspace.workspaceId, phone)) {
    throw new ConflictError('Nomor WA/HP pelanggan sudah terdaftar', 'CUSTOMER_PHONE_CONFLICT')
  }

  const customerId = crypto.randomUUID()
  const maskCode = await generateUniqueMaskCode(db, workspace.workspaceId)
  const now = new Date()

  await createCustomerBatch(db, {
    id: customerId,
    workspaceId: workspace.workspaceId,
    maskCode,
    fullName: input.fullName.trim(),
    phone,
    email: normalizeOptionalText(input.email)?.toLowerCase() ?? null,
    address: normalizeOptionalText(input.address) ?? null,
    segmentTag: input.segmentTag ?? 'new',
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('customers', bindings)
  return getWorkspaceCustomer(actor, customerId, bindings)
}

export async function updateWorkspaceCustomer(
  actor: AuthActor,
  customerId: string,
  input: UpdateCustomerInput,
  bindings: RuntimeBindings
): Promise<CustomerDto> {
  const workspace = requireActiveWorkspace(actor)
  if (
    input.fullName === undefined &&
    input.phone === undefined &&
    input.email === undefined &&
    input.address === undefined &&
    input.segmentTag === undefined &&
    input.doNotContact === undefined
  ) {
    throw new BadRequestError('Tidak ada perubahan pelanggan yang dikirimkan')
  }

  const db = requireDb(bindings)
  const existing = await findCustomerById(db, workspace.workspaceId, customerId)
  if (!existing) {
    throw new NotFoundError('Pelanggan tidak ditemukan')
  }

  const nextPhone = input.phone === undefined ? undefined : normalizePhoneNumber(input.phone)
  if (nextPhone && (await findCustomerByPhone(db, workspace.workspaceId, nextPhone, customerId))) {
    throw new ConflictError('Nomor WA/HP pelanggan sudah terdaftar', 'CUSTOMER_PHONE_CONFLICT')
  }

  await updateCustomerBatch(db, {
    customerId,
    workspaceId: workspace.workspaceId,
    updates: {
      ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
      ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
      ...(input.email !== undefined
        ? { email: normalizeOptionalText(input.email)?.toLowerCase() ?? null }
        : {}),
      ...(input.address !== undefined ? { address: normalizeOptionalText(input.address) } : {}),
      ...(input.segmentTag !== undefined ? { segmentTag: input.segmentTag } : {}),
      ...(input.doNotContact !== undefined ? { doNotContact: input.doNotContact } : {})
    },
    now: new Date()
  })
  await bumpModuleCache('customers', bindings)
  return getWorkspaceCustomer(actor, customerId, bindings)
}

export async function deleteWorkspaceCustomer(
  actor: AuthActor,
  customerId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; customerId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findCustomerById(db, workspace.workspaceId, customerId)
  if (!existing) {
    throw new NotFoundError('Pelanggan tidak ditemukan')
  }

  const now = new Date()
  await softDeleteCustomerBatch(db, {
    customerId,
    workspaceId: workspace.workspaceId,
    displayName: `${existing.fullName} (${existing.maskCode})`,
    snapshotJson: JSON.stringify({
      id: existing.id,
      maskCode: existing.maskCode,
      segmentTag: existing.segmentTag
    }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('customers', bindings)
  return { deleted: true, customerId }
}
