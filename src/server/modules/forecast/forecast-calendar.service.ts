import 'server-only'
import { BadRequestError, NotFoundError } from '@/server/api/errors'
import {
  bumpModuleCache,
  computeTrashPurgeDate,
  formatBusinessDate,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import {
  createCalendarEventBatch,
  findCalendarEventById,
  listCalendarEventsCursor,
  seedCalendarEventsBatch,
  softDeleteCalendarEventBatch,
  updateCalendarEventRow
} from './forecast-calendar-queries'
import { INDONESIAN_STARTER_CALENDAR } from './forecast-engine'
import type {
  CalendarEventDto,
  CreateCalendarEventInput,
  ListCalendarQuery,
  UpdateCalendarEventInput
} from './forecast.types'

type CalendarRow = NonNullable<Awaited<ReturnType<typeof findCalendarEventById>>>

function mapCalendarDto(row: CalendarRow): CalendarEventDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    eventDate: row.eventDate,
    title: row.title,
    eventCategory: row.eventCategory,
    impactWeightBps: row.impactWeightBps,
    isRecurringMonthly: row.isRecurringMonthly,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

function decodeCalendarCursor(cursor: string): { eventDate: string; id: string } {
  const match = /^(\d{4}-\d{2}-\d{2})_([\w-]+)$/.exec(cursor)
  if (!match) {
    throw new BadRequestError('Cursor pagination tidak valid', 'INVALID_CURSOR')
  }
  return { eventDate: match[1], id: match[2] }
}

function calendarSeedKey(event: {
  eventDate: string
  title: string
  isRecurringMonthly: boolean
}): string {
  return `${event.isRecurringMonthly ? 'monthly' : event.eventDate}:${event.title}`
}

export async function listWorkspaceCalendarEvents(
  actor: AuthActor,
  query: ListCalendarQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<CalendarEventDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const rows = await listCalendarEventsCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    fromDate: query.fromDate,
    toDate: query.toDate,
    cursor: query.cursor ? decodeCalendarCursor(query.cursor) : undefined,
    limit
  })
  const hasMore = rows.length > limit
  const items = rows.slice(0, limit).map(mapCalendarDto)
  const last = items.at(-1)
  return {
    items,
    hasMore,
    nextCursor: hasMore && last ? `${last.eventDate}_${last.id}` : null
  }
}

export async function createWorkspaceCalendarEvent(
  actor: AuthActor,
  input: CreateCalendarEventInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<CalendarEventDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const eventId = crypto.randomUUID()
  await createCalendarEventBatch(db, {
    id: eventId,
    workspaceId: workspace.workspaceId,
    eventDate: input.eventDate,
    title: input.title.trim(),
    eventCategory: input.eventCategory,
    impactWeightBps: input.impactWeightBps ?? 10000,
    isRecurringMonthly: input.isRecurringMonthly ?? false,
    notes: input.notes?.trim() || null,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpModuleCache('forecast', bindings)
  const created = await findCalendarEventById(db, workspace.workspaceId, eventId)
  if (!created) {
    throw new NotFoundError('Agenda kalender tidak ditemukan')
  }
  return mapCalendarDto(created)
}

export async function seedIndonesianCalendar(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<{ insertedCount: number }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const now = new Date()
  const year = Number(formatBusinessDate(now, 'Asia/Jakarta').slice(0, 4))
  const existing = await listCalendarEventsCursor(db, {
    workspaceId: workspace.workspaceId,
    limit: 100
  })
  const existingKeys = new Set(existing.map(calendarSeedKey))

  const toInsert = INDONESIAN_STARTER_CALENDAR.map((tpl) => {
    const eventDate = tpl.isRecurringMonthly
      ? `${year}-01-${tpl.monthDay}`
      : `${year}-${tpl.monthDay}`
    return {
      id: crypto.randomUUID(),
      eventDate,
      title: tpl.title,
      eventCategory: tpl.eventCategory,
      impactWeightBps: tpl.impactWeightBps,
      isRecurringMonthly: tpl.isRecurringMonthly
    }
  }).filter((item) => !existingKeys.has(calendarSeedKey(item)))

  await seedCalendarEventsBatch(db, { workspaceId: workspace.workspaceId, events: toInsert, now })
  await bumpModuleCache('forecast', bindings)
  return { insertedCount: toInsert.length }
}

export async function updateWorkspaceCalendarEvent(
  actor: AuthActor,
  eventId: string,
  input: UpdateCalendarEventInput,
  bindings: RuntimeBindings
): Promise<CalendarEventDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!(await findCalendarEventById(db, workspace.workspaceId, eventId))) {
    throw new NotFoundError('Agenda kalender tidak ditemukan')
  }
  if (
    input.eventDate === undefined &&
    input.title === undefined &&
    input.eventCategory === undefined &&
    input.impactWeightBps === undefined &&
    input.isRecurringMonthly === undefined &&
    input.notes === undefined
  ) {
    throw new BadRequestError('Tidak ada perubahan agenda kalender yang dikirimkan')
  }
  await updateCalendarEventRow(db, {
    eventId,
    workspaceId: workspace.workspaceId,
    updates: {
      ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.eventCategory !== undefined ? { eventCategory: input.eventCategory } : {}),
      ...(input.impactWeightBps !== undefined ? { impactWeightBps: input.impactWeightBps } : {}),
      ...(input.isRecurringMonthly !== undefined
        ? { isRecurringMonthly: input.isRecurringMonthly }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {})
    },
    now: new Date()
  })
  await bumpModuleCache('forecast', bindings)
  const updated = await findCalendarEventById(db, workspace.workspaceId, eventId)
  if (!updated) {
    throw new NotFoundError('Agenda kalender tidak ditemukan')
  }
  return mapCalendarDto(updated)
}

export async function deleteWorkspaceCalendarEvent(
  actor: AuthActor,
  eventId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; eventId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findCalendarEventById(db, workspace.workspaceId, eventId)
  if (!existing) {
    throw new NotFoundError('Agenda kalender tidak ditemukan')
  }
  const now = new Date()
  await softDeleteCalendarEventBatch(db, {
    eventId,
    workspaceId: workspace.workspaceId,
    displayName: `${existing.title} (${existing.eventDate})`,
    snapshotJson: JSON.stringify({
      id: existing.id,
      eventDate: existing.eventDate,
      title: existing.title
    }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('forecast', bindings)
  return { deleted: true, eventId }
}
