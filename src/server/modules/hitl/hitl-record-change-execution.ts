import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { z } from 'zod'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import { computeTrashPurgeDate } from '@/server/api/module-helpers'
import {
  auditLogs,
  businessCalendarEvents,
  cashflowEntries,
  customers,
  promos,
  suppliers,
  trash
} from '@/server/db/schema'
import { hasPermission } from '@/shared/permissions'
import { RECORD_CHANGE_ENTITIES, RECORD_CHANGE_PERMISSIONS } from '@/shared/record-change'
import { recordChangesSchema, type RecordChanges } from '../chat/chat-record-action'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'

const payloadSchema = z.object({
  entity: z.enum(RECORD_CHANGE_ENTITIES),
  operation: z.enum(['update', 'delete']),
  recordId: z.string().min(1),
  label: z.string().min(1).max(240),
  expectedUpdatedAt: z.number().int(),
  changes: recordChangesSchema
})

type Payload = z.infer<typeof payloadSchema>

const TABLES = {
  promo: promos,
  supplier: suppliers,
  customer: customers,
  cashflow: cashflowEntries,
  calendar: businessCalendarEvents
} as const

const TRASH_TYPES = {
  promo: 'promo',
  supplier: 'supplier',
  customer: 'customer',
  cashflow: 'cashflow_entry',
  calendar: 'business_calendar_event'
} as const

function scope(ctx: BuildExecutionContext, payload: Payload) {
  const table = TABLES[payload.entity]
  return and(
    eq(table.id, payload.recordId),
    eq(table.workspaceId, ctx.workspaceId),
    isNull(table.deletedAt),
    payload.entity === 'cashflow' ? eq(cashflowEntries.entrySource, 'manual') : undefined
  )
}

async function assertPromoDiscount(
  ctx: BuildExecutionContext,
  payload: Payload,
  discountValue: number
): Promise<void> {
  const [promo] = await ctx.db
    .select({ promoType: promos.promoType })
    .from(promos)
    .where(scope(ctx, payload))
    .limit(1)
  if (promo?.promoType !== 'percentage') {
    throw new BadRequestError('Besar potongan promo ini diubah lewat halaman promo')
  }
  if (discountValue > ctx.limits.maxDiscountPercent) {
    throw new ForbiddenError(`Diskon ${discountValue}% melebihi batas jabatanmu`)
  }
}

function promoValues(ctx: BuildExecutionContext, changes: RecordChanges) {
  const { discountValue, endDate, name, isActive } = changes
  return {
    name,
    discountValue,
    isActive,
    endsAt: endDate ? new Date(`${endDate}T23:59:59+07:00`) : undefined,
    catalogVersion: sql`${promos.catalogVersion} + 1`,
    updatedAt: ctx.now
  }
}

function updateStatement(ctx: BuildExecutionContext, payload: Payload): BatchItem<'sqlite'> {
  const { name, contactName, leadTimeDays, notes, address, segmentTag } = payload.changes
  const { eventDate, eventCategory } = payload.changes
  const where = scope(ctx, payload)
  const updatedAt = ctx.now
  if (payload.entity === 'promo') {
    return ctx.db.update(promos).set(promoValues(ctx, payload.changes)).where(where)
  }
  if (payload.entity === 'supplier') {
    return ctx.db
      .update(suppliers)
      .set({ name, contactName, leadTimeDays, notes, address, updatedAt })
      .where(where)
  }
  if (payload.entity === 'customer') {
    return ctx.db.update(customers).set({ fullName: name, segmentTag, updatedAt }).where(where)
  }
  if (payload.entity === 'calendar') {
    return ctx.db
      .update(businessCalendarEvents)
      .set({ title: name, eventDate, eventCategory, notes, updatedAt })
      .where(where)
  }
  throw new BadRequestError('Catatan kas tidak bisa diubah, hanya dihapus')
}

function deleteStatements(
  ctx: BuildExecutionContext,
  payload: Payload,
  actorId: string
): BatchItem<'sqlite'>[] {
  return [
    ctx.db
      .update(TABLES[payload.entity])
      .set({ deletedAt: ctx.now, deletedBy: actorId, updatedAt: ctx.now })
      .where(scope(ctx, payload)),
    ctx.db.insert(trash).values({
      workspaceId: ctx.workspaceId,
      entityType: TRASH_TYPES[payload.entity],
      entityId: payload.recordId,
      displayName: payload.label,
      snapshotJson: JSON.stringify({ id: payload.recordId, label: payload.label }),
      deletedBy: actorId,
      deletedAt: ctx.now,
      purgeAfter: computeTrashPurgeDate(ctx.now)
    })
  ]
}

export async function buildRecordChangeStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft | { conflict: string }> {
  const parsed = payloadSchema.safeParse(ctx.payload)
  if (!parsed.success) throw new BadRequestError('Isi saran perubahan data tidak valid')
  const payload = parsed.data
  const permission = RECORD_CHANGE_PERMISSIONS[payload.entity]
  if (!ctx.actorId || !hasPermission(ctx.actorPermissions ?? [], permission)) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mengubah data ini')
  }
  const table = TABLES[payload.entity]
  const [current] = await ctx.db
    .select({ updatedAt: table.updatedAt })
    .from(table)
    .where(scope(ctx, payload))
    .limit(1)
  if (!current) return { conflict: `${payload.label} sudah tidak ada` }
  if (current.updatedAt.getTime() !== payload.expectedUpdatedAt) {
    return { conflict: `${payload.label} sudah berubah sejak saran dibuat` }
  }
  const { discountValue } = payload.changes
  if (payload.entity === 'promo' && discountValue !== undefined) {
    await assertPromoDiscount(ctx, payload, discountValue)
  }
  const statements =
    payload.operation === 'delete'
      ? deleteStatements(ctx, payload, ctx.actorId)
      : [updateStatement(ctx, payload)]
  statements.push(
    ctx.db.insert(auditLogs).values({
      workspaceId: ctx.workspaceId,
      requestId: ctx.requestId ?? null,
      eventCategory: payload.operation === 'delete' ? 'trash' : 'hitl',
      action: `ai_record.${payload.entity}_${payload.operation}`,
      entityType: TRASH_TYPES[payload.entity],
      entityId: payload.recordId,
      actorId: ctx.actorId,
      actorRole: ctx.actorRole,
      executionStatus: 'success',
      occurredAt: ctx.now
    })
  )
  return { statements, executedEntityType: 'record_change', executedEntityId: payload.recordId }
}
