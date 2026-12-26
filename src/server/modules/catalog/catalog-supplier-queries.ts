import 'server-only'
import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, suppliers, trash } from '@/server/db/schema'

const SUPPLIER_FIELDS = {
  id: suppliers.id,
  workspaceId: suppliers.workspaceId,
  name: suppliers.name,
  contactName: suppliers.contactName,
  phone: suppliers.phone,
  email: suppliers.email,
  leadTimeDays: suppliers.leadTimeDays,
  notes: suppliers.notes,
  address: suppliers.address,
  latitude: suppliers.latitude,
  longitude: suppliers.longitude,
  createdAt: suppliers.createdAt,
  updatedAt: suppliers.updatedAt
}

export async function listSuppliersCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    likePattern?: string | null
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [eq(suppliers.workspaceId, params.workspaceId), isNull(suppliers.deletedAt)]
  if (params.likePattern) {
    const searchFilter = or(
      sql`${suppliers.name} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${suppliers.contactName} LIKE ${params.likePattern} ESCAPE '\\'`,
      sql`${suppliers.phone} LIKE ${params.likePattern} ESCAPE '\\'`
    )
    if (searchFilter) {
      conditions.push(searchFilter)
    }
  }
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      lt(suppliers.createdAt, params.cursorCreatedAt),
      and(eq(suppliers.createdAt, params.cursorCreatedAt), lt(suppliers.id, params.cursorId))
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }
  return db
    .select(SUPPLIER_FIELDS)
    .from(suppliers)
    .where(and(...conditions))
    .orderBy(desc(suppliers.createdAt), desc(suppliers.id))
    .limit(params.limit + 1)
}

export async function findSupplierById(db: AppDatabase, workspaceId: string, supplierId: string) {
  const rows = await db
    .select(SUPPLIER_FIELDS)
    .from(suppliers)
    .where(
      and(
        eq(suppliers.id, supplierId),
        eq(suppliers.workspaceId, workspaceId),
        isNull(suppliers.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function createSupplierBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    name: string
    contactName: string | null
    phone: string | null
    email: string | null
    leadTimeDays: number
    notes: string | null
    address: string | null
    latitude: number | null
    longitude: number | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(suppliers).values({
      id: params.id,
      workspaceId: params.workspaceId,
      name: params.name,
      contactName: params.contactName,
      phone: params.phone,
      email: params.email,
      leadTimeDays: params.leadTimeDays,
      notes: params.notes,
      address: params.address,
      latitude: params.latitude,
      longitude: params.longitude,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'supplier_created',
      entityType: 'supplier',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updateSupplierBatch(
  db: AppDatabase,
  params: {
    supplierId: string
    workspaceId: string
    updates: {
      name?: string
      contactName?: string | null
      phone?: string | null
      email?: string | null
      leadTimeDays?: number
      notes?: string | null
      address?: string | null
      latitude?: number | null
      longitude?: number | null
    }
    now: Date
  }
): Promise<void> {
  await db
    .update(suppliers)
    .set({ ...params.updates, updatedAt: params.now })
    .where(
      and(
        eq(suppliers.id, params.supplierId),
        eq(suppliers.workspaceId, params.workspaceId),
        isNull(suppliers.deletedAt)
      )
    )
}

export async function softDeleteSupplierBatch(
  db: AppDatabase,
  params: {
    supplierId: string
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
  await db.batch([
    db
      .update(suppliers)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(suppliers.id, params.supplierId),
          eq(suppliers.workspaceId, params.workspaceId),
          isNull(suppliers.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'supplier',
      entityId: params.supplierId,
      displayName: params.displayName,
      snapshotJson: params.snapshotJson,
      deletedBy: params.actorId,
      deletedAt: params.now,
      purgeAfter: params.purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'supplier_soft_deleted',
      entityType: 'supplier',
      entityId: params.supplierId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
