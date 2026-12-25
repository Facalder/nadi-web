import 'server-only'
import { and, asc, eq, gt, gte, isNull, lte, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, businessCalendarEvents, trash } from '@/server/db/schema'
import type { CalendarEventCategory } from '@/shared/enums'

const CALENDAR_FIELDS = {
  id: businessCalendarEvents.id,
  workspaceId: businessCalendarEvents.workspaceId,
  eventDate: businessCalendarEvents.eventDate,
  title: businessCalendarEvents.title,
  eventCategory: businessCalendarEvents.eventCategory,
  impactWeightBps: businessCalendarEvents.impactWeightBps,
  isRecurringMonthly: businessCalendarEvents.isRecurringMonthly,
  notes: businessCalendarEvents.notes,
  createdAt: businessCalendarEvents.createdAt,
  updatedAt: businessCalendarEvents.updatedAt
}

export async function listCalendarEventsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    fromDate?: string
    toDate?: string
    cursor?: { eventDate: string; id: string }
    limit: number
  }
) {
  const conditions = [
    eq(businessCalendarEvents.workspaceId, params.workspaceId),
    isNull(businessCalendarEvents.deletedAt)
  ]
  if (params.fromDate) {
    const inRange = or(
      gte(businessCalendarEvents.eventDate, params.fromDate),
      eq(businessCalendarEvents.isRecurringMonthly, true)
    )
    if (inRange) {
      conditions.push(inRange)
    }
  }
  if (params.toDate) {
    conditions.push(lte(businessCalendarEvents.eventDate, params.toDate))
  }
  if (params.cursor) {
    const afterCursor = or(
      gt(businessCalendarEvents.eventDate, params.cursor.eventDate),
      and(
        eq(businessCalendarEvents.eventDate, params.cursor.eventDate),
        gt(businessCalendarEvents.id, params.cursor.id)
      )
    )
    if (afterCursor) {
      conditions.push(afterCursor)
    }
  }
  return db
    .select(CALENDAR_FIELDS)
    .from(businessCalendarEvents)
    .where(and(...conditions))
    .orderBy(asc(businessCalendarEvents.eventDate), asc(businessCalendarEvents.id))
    .limit(params.limit + 1)
}

export async function findCalendarEventById(db: AppDatabase, workspaceId: string, eventId: string) {
  const rows = await db
    .select(CALENDAR_FIELDS)
    .from(businessCalendarEvents)
    .where(
      and(
        eq(businessCalendarEvents.id, eventId),
        eq(businessCalendarEvents.workspaceId, workspaceId),
        isNull(businessCalendarEvents.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function createCalendarEventBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    eventDate: string
    title: string
    eventCategory: CalendarEventCategory
    impactWeightBps: number
    isRecurringMonthly: boolean
    notes: string | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(businessCalendarEvents).values({
      id: params.id,
      workspaceId: params.workspaceId,
      eventDate: params.eventDate,
      title: params.title,
      eventCategory: params.eventCategory,
      impactWeightBps: params.impactWeightBps,
      isRecurringMonthly: params.isRecurringMonthly,
      notes: params.notes,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'calendar_event_created',
      entityType: 'business_calendar_event',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function seedCalendarEventsBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    events: Array<{
      id: string
      eventDate: string
      title: string
      eventCategory: CalendarEventCategory
      impactWeightBps: number
      isRecurringMonthly: boolean
    }>
    now: Date
  }
): Promise<void> {
  if (params.events.length === 0) {
    return
  }
  await db.insert(businessCalendarEvents).values(
    params.events.map((ev) => ({
      ...ev,
      workspaceId: params.workspaceId,
      createdAt: params.now,
      updatedAt: params.now
    }))
  )
}

export async function updateCalendarEventRow(
  db: AppDatabase,
  params: {
    eventId: string
    workspaceId: string
    updates: {
      eventDate?: string
      title?: string
      eventCategory?: CalendarEventCategory
      impactWeightBps?: number
      isRecurringMonthly?: boolean
      notes?: string | null
    }
    now: Date
  }
): Promise<void> {
  await db
    .update(businessCalendarEvents)
    .set({ ...params.updates, updatedAt: params.now })
    .where(
      and(
        eq(businessCalendarEvents.id, params.eventId),
        eq(businessCalendarEvents.workspaceId, params.workspaceId),
        isNull(businessCalendarEvents.deletedAt)
      )
    )
}

export async function softDeleteCalendarEventBatch(
  db: AppDatabase,
  params: {
    eventId: string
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
      .update(businessCalendarEvents)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(businessCalendarEvents.id, params.eventId),
          eq(businessCalendarEvents.workspaceId, params.workspaceId),
          isNull(businessCalendarEvents.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'business_calendar_event',
      entityId: params.eventId,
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
      action: 'calendar_event_soft_deleted',
      entityType: 'business_calendar_event',
      entityId: params.eventId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
