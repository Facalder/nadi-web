import 'server-only'
import { and, desc, eq, isNull, like, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  businessCalendarEvents,
  cashflowEntries,
  customers,
  promos,
  suppliers
} from '@/server/db/schema'
import type { RecordChangeEntity } from '@/shared/record-change'

export type RecordCandidate = { id: string; label: string; updatedAt: Date }

const LIMIT = 6

function findPromos(db: AppDatabase, workspaceId: string, pattern: string) {
  return db
    .select({ id: promos.id, name: promos.name, code: promos.code, updatedAt: promos.updatedAt })
    .from(promos)
    .where(
      and(
        eq(promos.workspaceId, workspaceId),
        isNull(promos.deletedAt),
        or(like(promos.name, pattern), like(promos.code, pattern))
      )
    )
    .limit(LIMIT)
}

function findSuppliers(db: AppDatabase, workspaceId: string, pattern: string) {
  return db
    .select({ id: suppliers.id, label: suppliers.name, updatedAt: suppliers.updatedAt })
    .from(suppliers)
    .where(
      and(
        eq(suppliers.workspaceId, workspaceId),
        isNull(suppliers.deletedAt),
        like(suppliers.name, pattern)
      )
    )
    .limit(LIMIT)
}

function findCustomers(db: AppDatabase, workspaceId: string, pattern: string) {
  return db
    .select({ id: customers.id, label: customers.maskCode, updatedAt: customers.updatedAt })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, workspaceId),
        isNull(customers.deletedAt),
        or(like(customers.fullName, pattern), like(customers.maskCode, pattern))
      )
    )
    .limit(LIMIT)
}

function findCalendarEvents(db: AppDatabase, workspaceId: string, pattern: string) {
  return db
    .select({
      id: businessCalendarEvents.id,
      title: businessCalendarEvents.title,
      eventDate: businessCalendarEvents.eventDate,
      updatedAt: businessCalendarEvents.updatedAt
    })
    .from(businessCalendarEvents)
    .where(
      and(
        eq(businessCalendarEvents.workspaceId, workspaceId),
        isNull(businessCalendarEvents.deletedAt),
        like(businessCalendarEvents.title, pattern)
      )
    )
    .orderBy(desc(businessCalendarEvents.eventDate))
    .limit(LIMIT)
}

function findCashflows(db: AppDatabase, workspaceId: string, pattern: string) {
  return db
    .select({
      id: cashflowEntries.id,
      description: cashflowEntries.description,
      amountIdr: cashflowEntries.amountIdr,
      updatedAt: cashflowEntries.updatedAt
    })
    .from(cashflowEntries)
    .where(
      and(
        eq(cashflowEntries.workspaceId, workspaceId),
        isNull(cashflowEntries.deletedAt),
        eq(cashflowEntries.entrySource, 'manual'),
        like(cashflowEntries.description, pattern)
      )
    )
    .orderBy(desc(cashflowEntries.occurredAt))
    .limit(LIMIT)
}

export async function findRecordCandidates(
  db: AppDatabase,
  workspaceId: string,
  entity: RecordChangeEntity,
  target: string
): Promise<RecordCandidate[]> {
  const pattern = `%${target.replace(/[%_]/g, '')}%`
  if (entity === 'supplier') return findSuppliers(db, workspaceId, pattern)
  if (entity === 'customer') return findCustomers(db, workspaceId, pattern)
  if (entity === 'promo') {
    const rows = await findPromos(db, workspaceId, pattern)
    return rows.map((row) => ({ ...row, label: `${row.name} (${row.code})` }))
  }
  if (entity === 'calendar') {
    const rows = await findCalendarEvents(db, workspaceId, pattern)
    return rows.map((row) => ({ ...row, label: `${row.title} (${row.eventDate})` }))
  }
  const rows = await findCashflows(db, workspaceId, pattern)
  return rows.map((row) => ({ ...row, label: `${row.description} (Rp${row.amountIdr})` }))
}
