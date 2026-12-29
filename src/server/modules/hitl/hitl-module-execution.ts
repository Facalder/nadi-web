import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import {
  businessCalendarEvents,
  cashflowEntries,
  customers,
  workspaceRoles
} from '@/server/db/schema'
import { assertRoleLimitsWithinDelegation } from '@/server/modules/roles/roles-guards'
import {
  CALENDAR_EVENT_CATEGORIES,
  CASHFLOW_CATEGORIES,
  CASHFLOW_ENTRY_TYPES,
  CUSTOMER_SEGMENTS
} from '@/shared/enums'
import { hasPermission, permissionSchema } from '@/shared/permissions'
import { isReservedRoleSlug } from '@/shared/routes'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'
import { redactFreeTextPii } from './hitl-pii-redactor'

const roleCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional(),
  permissions: z.array(permissionSchema).min(1).max(40),
  maxPoAmountIdr: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  maxDiscountPercent: z.number().int().min(0).max(100).nullable().optional()
})

const customerCreateSchema = z.object({
  customers: z
    .array(
      z.object({
        fullName: z.string().trim().min(2).max(100),
        phone: z.string().trim().max(30).optional(),
        email: z.string().trim().email().max(120).optional().or(z.literal('')),
        address: z.string().trim().max(240).optional(),
        segmentTag: z.enum(CUSTOMER_SEGMENTS).default('new')
      })
    )
    .min(1)
    .max(20)
})

const cashflowCreateSchema = z.object({
  entries: z
    .array(
      z.object({
        entryType: z.enum(CASHFLOW_ENTRY_TYPES).default('expense'),
        category: z.enum(CASHFLOW_CATEGORIES).default('operasional'),
        description: z.string().trim().min(2).max(240),
        amountIdr: z.number().int().min(1).max(1_000_000_000),
        occurredAt: z.string().datetime().optional()
      })
    )
    .min(1)
    .max(20)
})

const calendarEventCreateSchema = z.object({
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string().trim().min(2).max(120),
  eventCategory: z.enum(CALENDAR_EVENT_CATEGORIES).default('local_event'),
  impactWeightBps: z.number().int().min(5000).max(30000).default(11000),
  isRecurringMonthly: z.boolean().default(false),
  notes: z.string().trim().max(240).optional()
})

function slugifyRoleName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
  return base || `jabatan-${crypto.randomUUID().slice(0, 6)}`
}

export async function buildRoleCreateStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> {
  if (ctx.actorPermissions && !hasPermission(ctx.actorPermissions, 'roles:manage')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mengelola jabatan')
  }
  const parsed = roleCreateSchema.safeParse(ctx.payload)
  if (!parsed.success) {
    throw new BadRequestError('Isi data jabatan pada saran tidak valid')
  }
  const actorPermSet = ctx.actorPermissions ? new Set(ctx.actorPermissions) : null
  const uniquePerms = Array.from(new Set(parsed.data.permissions))
  if (actorPermSet && uniquePerms.some((perm) => !actorPermSet.has(perm))) {
    throw new ForbiddenError('Tidak dapat memberikan izin yang melebihi wewenangmu sendiri')
  }
  const roleLimits = {
    maxPoAmountIdr: parsed.data.maxPoAmountIdr ?? null,
    maxDiscountPercent: parsed.data.maxDiscountPercent ?? null
  }
  if (ctx.runtime?.actor.workspace) {
    await assertRoleLimitsWithinDelegation(ctx.db, ctx.runtime.actor.workspace, roleLimits)
  } else if (ctx.actorRole !== 'pemilik' && ctx.actorRole !== 'owner') {
    if (
      (roleLimits.maxPoAmountIdr !== null &&
        roleLimits.maxPoAmountIdr > ctx.limits.maxPoAmountIdr) ||
      (roleLimits.maxDiscountPercent !== null &&
        roleLimits.maxDiscountPercent > ctx.limits.maxDiscountPercent)
    ) {
      throw new ForbiddenError(
        'Batas belanja atau diskon melebihi batas delegasimu',
        'PRIVILEGE_ESCALATION_DENIED'
      )
    }
  }

  const rawSlug = slugifyRoleName(parsed.data.name)
  const baseSlug = isReservedRoleSlug(rawSlug) ? `peran-${rawSlug}` : rawSlug
  const existing = await ctx.db
    .select({ slug: workspaceRoles.slug })
    .from(workspaceRoles)
    .where(and(eq(workspaceRoles.workspaceId, ctx.workspaceId), isNull(workspaceRoles.deletedAt)))
  const taken = new Set(existing.map((row) => row.slug.toLowerCase()))
  const slug = taken.has(baseSlug) ? `${baseSlug}-${crypto.randomUUID().slice(0, 4)}` : baseSlug
  const roleId = crypto.randomUUID()

  return {
    statements: [
      ctx.db.insert(workspaceRoles).values({
        id: roleId,
        workspaceId: ctx.workspaceId,
        systemKey: null,
        slug,
        name: redactFreeTextPii(parsed.data.name).slice(0, 60),
        description: parsed.data.description
          ? redactFreeTextPii(parsed.data.description).slice(0, 240)
          : null,
        isSystem: false,
        permissionsJson: JSON.stringify(uniquePerms),
        maxPoAmountIdr: parsed.data.maxPoAmountIdr ?? null,
        maxDiscountPercent: parsed.data.maxDiscountPercent ?? null,
        createdBy: ctx.actorId,
        updatedBy: ctx.actorId,
        createdAt: ctx.now,
        updatedAt: ctx.now
      })
    ],
    executedEntityType: 'workspace_role',
    executedEntityId: roleId
  }
}

export async function buildCustomerCreateStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> {
  if (ctx.actorPermissions && !hasPermission(ctx.actorPermissions, 'customers:manage')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mencatat pelanggan')
  }
  const parsed = customerCreateSchema.safeParse(ctx.payload)
  if (!parsed.success) {
    throw new BadRequestError('Isi data pelanggan pada saran tidak valid')
  }
  const existingRows = await ctx.db
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.workspaceId, ctx.workspaceId), isNull(customers.deletedAt)))
  const existingPhones = new Set(
    existingRows.map((row) => row.phone?.trim()).filter((p): p is string => Boolean(p))
  )
  const seenPhones = new Set<string>()
  const records = parsed.data.customers
    .map((item) => {
      const phone = item.phone?.trim() || null
      if (phone && (existingPhones.has(phone) || seenPhones.has(phone))) {
        return null
      }
      if (phone) seenPhones.add(phone)
      const id = crypto.randomUUID()
      return {
        id,
        workspaceId: ctx.workspaceId,
        maskCode: `CUST-${id.slice(0, 6).toUpperCase()}`,
        fullName: item.fullName.trim().slice(0, 100),
        phone,
        email: item.email?.trim() || null,
        address: item.address?.trim().slice(0, 240) || null,
        segmentTag: item.segmentTag,
        createdAt: ctx.now,
        updatedAt: ctx.now
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  if (records.length === 0) {
    throw new BadRequestError('Semua pelanggan pada saran sudah tercatat di tokomu')
  }

  return {
    statements: buildInsertStatements(ctx.db, customers, records),
    executedEntityType: 'customer',
    executedEntityId: records[0].id
  }
}

export function buildCashflowCreateStatements(ctx: BuildExecutionContext): ExecutionActionDraft {
  if (ctx.actorPermissions && !hasPermission(ctx.actorPermissions, 'cashflow:manage')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mencatat arus kas')
  }
  const parsed = cashflowCreateSchema.safeParse(ctx.payload)
  if (!parsed.success) {
    throw new BadRequestError('Isi catatan arus kas pada saran tidak valid')
  }
  const records = parsed.data.entries.map((entry) => ({
    id: crypto.randomUUID(),
    workspaceId: ctx.workspaceId,
    entryType: entry.entryType,
    category: entry.category,
    description: redactFreeTextPii(entry.description).slice(0, 240),
    amountIdr: entry.amountIdr,
    occurredAt: entry.occurredAt ? new Date(entry.occurredAt) : ctx.now,
    entrySource: 'manual' as const,
    sourceProposalId: ctx.proposal.id,
    createdBy: ctx.actorId,
    createdAt: ctx.now,
    updatedAt: ctx.now
  }))

  return {
    statements: buildInsertStatements(ctx.db, cashflowEntries, records),
    executedEntityType: 'cashflow_entry',
    executedEntityId: records[0].id
  }
}

export function buildModuleActionStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> | ExecutionActionDraft | null {
  switch (ctx.proposal.actionType) {
    case 'role_create':
      return buildRoleCreateStatements(ctx)
    case 'customer_create':
      return buildCustomerCreateStatements(ctx)
    case 'cashflow_create':
      return buildCashflowCreateStatements(ctx)
    case 'calendar_event_create':
      return buildCalendarEventCreateStatements(ctx)
    default:
      return null
  }
}

export function buildCalendarEventCreateStatements(
  ctx: BuildExecutionContext
): ExecutionActionDraft {
  if (ctx.actorPermissions && !hasPermission(ctx.actorPermissions, 'forecast:manage')) {
    throw new ForbiddenError('Jabatanmu belum memiliki izin mengelola kalender bisnis')
  }
  const parsed = calendarEventCreateSchema.safeParse(ctx.payload)
  if (!parsed.success) {
    throw new BadRequestError('Isi agenda kalender pada saran tidak valid')
  }
  const eventId = crypto.randomUUID()
  return {
    statements: [
      ctx.db.insert(businessCalendarEvents).values({
        id: eventId,
        workspaceId: ctx.workspaceId,
        eventDate: parsed.data.eventDate,
        title: redactFreeTextPii(parsed.data.title).slice(0, 120),
        eventCategory: parsed.data.eventCategory,
        impactWeightBps: parsed.data.impactWeightBps,
        isRecurringMonthly: parsed.data.isRecurringMonthly,
        notes: parsed.data.notes ? redactFreeTextPii(parsed.data.notes).slice(0, 240) : null,
        createdAt: ctx.now,
        updatedAt: ctx.now
      })
    ],
    executedEntityType: 'business_calendar_event',
    executedEntityId: eventId
  }
}
