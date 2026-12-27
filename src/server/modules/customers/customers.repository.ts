import 'server-only'
import { and, desc, eq, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, customers, trash, workspaceAiPolicies } from '@/server/db/schema'
import type { CustomerSegment } from '@/shared/enums'

const CUSTOMER_UI_FIELDS = {
  id: customers.id,
  workspaceId: customers.workspaceId,
  maskCode: customers.maskCode,
  fullName: customers.fullName,
  phone: customers.phone,
  email: customers.email,
  address: customers.address,
  segmentTag: customers.segmentTag,
  totalOrdersCount: customers.totalOrdersCount,
  totalSpentIdr: customers.totalSpentIdr,
  lastTransactionAt: customers.lastTransactionAt,
  doNotContact: customers.doNotContact,
  createdAt: customers.createdAt,
  updatedAt: customers.updatedAt
}

const CUSTOMER_MASKED_FIELDS = {
  id: customers.id,
  maskCode: customers.maskCode,
  segmentTag: customers.segmentTag,
  totalOrdersCount: customers.totalOrdersCount,
  totalSpentIdr: customers.totalSpentIdr,
  lastTransactionAt: customers.lastTransactionAt,
  createdAt: customers.createdAt
}

export async function listCustomersCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    likePattern?: string | null
    phoneLikePattern?: string | null
    segmentTag?: CustomerSegment
    archived?: boolean
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(customers.workspaceId, params.workspaceId),
    isNull(customers.deletedAt),
    params.archived ? isNotNull(customers.archivedAt) : isNull(customers.archivedAt)
  ]
  if (params.likePattern) {
    const searchFilter = or(
      sql`${customers.fullName} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${customers.phone} LIKE ${params.likePattern} ESCAPE '\\'`,
      ...(params.phoneLikePattern
        ? [sql`${customers.phone} LIKE ${params.phoneLikePattern} ESCAPE '\\'`]
        : []),
      sql`${customers.email} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${customers.maskCode} LIKE ${params.likePattern} ESCAPE '\\'`
    )
    if (searchFilter) conditions.push(searchFilter)
  }
  if (params.segmentTag) conditions.push(eq(customers.segmentTag, params.segmentTag))
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      lt(customers.createdAt, params.cursorCreatedAt),
      and(eq(customers.createdAt, params.cursorCreatedAt), lt(customers.id, params.cursorId))
    )
    if (cursorFilter) conditions.push(cursorFilter)
  }

  return db
    .select(CUSTOMER_UI_FIELDS)
    .from(customers)
    .where(and(...conditions))
    .orderBy(desc(customers.createdAt), desc(customers.id))
    .limit(params.limit + 1)
}

export async function listMaskedCustomersCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    segmentTag?: CustomerSegment
    archived?: boolean
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(customers.workspaceId, params.workspaceId),
    isNull(customers.deletedAt),
    params.archived ? isNotNull(customers.archivedAt) : isNull(customers.archivedAt)
  ]
  if (params.segmentTag) conditions.push(eq(customers.segmentTag, params.segmentTag))
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      lt(customers.createdAt, params.cursorCreatedAt),
      and(eq(customers.createdAt, params.cursorCreatedAt), lt(customers.id, params.cursorId))
    )
    if (cursorFilter) conditions.push(cursorFilter)
  }
  return db
    .select(CUSTOMER_MASKED_FIELDS)
    .from(customers)
    .where(and(...conditions))
    .orderBy(desc(customers.createdAt), desc(customers.id))
    .limit(params.limit + 1)
}

export async function findCustomerById(db: AppDatabase, workspaceId: string, customerId: string) {
  const rows = await db
    .select(CUSTOMER_UI_FIELDS)
    .from(customers)
    .where(
      and(
        eq(customers.id, customerId),
        eq(customers.workspaceId, workspaceId),
        isNull(customers.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findCustomerByPhone(
  db: AppDatabase,
  workspaceId: string,
  phone: string,
  excludeCustomerId?: string
) {
  const conditions = [
    eq(customers.workspaceId, workspaceId),
    eq(customers.phone, phone),
    isNull(customers.deletedAt)
  ]
  if (excludeCustomerId) conditions.push(ne(customers.id, excludeCustomerId))
  const [row] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(and(...conditions))
    .limit(1)
  return row ?? null
}

export async function findCustomerByMaskCode(
  db: AppDatabase,
  workspaceId: string,
  maskCode: string
) {
  const [row] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        eq(customers.maskCode, maskCode),
        isNull(customers.deletedAt)
      )
    )
    .limit(1)
  return row ?? null
}

export async function createCustomerBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    maskCode: string
    fullName: string
    phone: string | null
    email: string | null
    address: string | null
    segmentTag: CustomerSegment
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(customers).values({
      id: params.id,
      workspaceId: params.workspaceId,
      maskCode: params.maskCode,
      fullName: params.fullName,
      phone: params.phone,
      email: params.email,
      address: params.address,
      segmentTag: params.segmentTag,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'customer_created',
      entityType: 'customer',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      maskedDataRefsJson: JSON.stringify([{ maskCode: params.maskCode }]),
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updateCustomerBatch(
  db: AppDatabase,
  params: {
    customerId: string
    workspaceId: string
    updates: Partial<
      Pick<
        typeof customers.$inferInsert,
        'fullName' | 'phone' | 'email' | 'address' | 'segmentTag' | 'doNotContact'
      >
    >
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(customers)
      .set({ ...params.updates, updatedAt: params.now })
      .where(
        and(
          eq(customers.id, params.customerId),
          eq(customers.workspaceId, params.workspaceId),
          isNull(customers.deletedAt)
        )
      ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId))
  ])
}

export async function softDeleteCustomerBatch(
  db: AppDatabase,
  params: {
    customerId: string
    workspaceId: string
    displayName: string
    snapshotJson: string
    purgeAfter: Date
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const { workspaceId, customerId, now } = params
  await db.batch([
    db
      .update(customers)
      .set({ deletedAt: now, deletedBy: params.actorId, updatedAt: now })
      .where(
        and(
          eq(customers.id, customerId),
          eq(customers.workspaceId, workspaceId),
          isNull(customers.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId,
      entityType: 'customer',
      entityId: customerId,
      displayName: params.displayName,
      snapshotJson: params.snapshotJson,
      deletedBy: params.actorId,
      deletedAt: now,
      purgeAfter: params.purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'customer_soft_deleted',
      entityType: 'customer',
      entityId: customerId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: now
    })
  ])
}
