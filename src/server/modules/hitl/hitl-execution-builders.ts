import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import {
  aiActionProposals,
  auditLogs,
  promos,
  purchaseOrderItems,
  purchaseOrders
} from '@/server/db/schema'
import { PROMO_TYPES } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import {
  buildCustomerBlastStatements,
  buildExpenseCategorizationStatements,
  buildPriceChangeStatements,
  buildStockAdjustStatements,
  type BuildExecutionContext,
  type ExecutionActionDraft
} from './hitl-execution-ops'
import {
  findActiveProductsForExecution,
  findPromoForExecution,
  findSupplierForExecution
} from './hitl-execution-queries'
import { buildModuleActionStatements } from './hitl-module-execution'
import { redactFreeTextPii } from './hitl-pii-redactor'
import { buildStarterDataSeedStatements } from './hitl-starter-execution'

const promoPayloadSchema = z.object({
  promoId: z.string().min(1).optional(),
  code: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  promoType: z.enum(PROMO_TYPES).default('percentage'),
  discountValue: z.number().int().min(1).default(10),
  minPurchaseIdr: z.number().int().min(0).default(0),
  durationDays: z.number().int().min(1).max(90).default(7)
})

const poPayloadSchema = z.object({
  supplierId: z.string().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qtyOrdered: z.number().int().min(1),
        unitCostIdr: z.number().int().min(0)
      })
    )
    .min(1),
  notes: z.string().max(400).optional()
})

export type ProposalExecutionPlan =
  | { kind: 'stale_conflict'; reason: string }
  | ({ kind: 'ready' } & ExecutionActionDraft)

async function buildPromoStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft | { conflict: string }> {
  const parsed = promoPayloadSchema.parse(ctx.payload)
  if (parsed.promoId) {
    const existing = await findPromoForExecution(ctx.db, ctx.workspaceId, parsed.promoId)
    if (!existing) {
      throw new BadRequestError('Promo target aktivasi tidak ditemukan')
    }
    if (
      ctx.proposal.expectedTargetVersion !== null &&
      existing.catalogVersion !== ctx.proposal.expectedTargetVersion
    ) {
      return {
        conflict: `Promo catalogVersion berubah (${ctx.proposal.expectedTargetVersion} -> ${existing.catalogVersion})`
      }
    }
    if (
      existing.promoType === 'percentage' &&
      existing.discountValue > ctx.limits.maxDiscountPercent
    ) {
      throw new ForbiddenError(
        `Diskon ${existing.discountValue}% melebihi batas delegasi (${ctx.limits.maxDiscountPercent}%)`
      )
    }
    return {
      statements: [
        ctx.db
          .update(promos)
          .set({
            isActive: true,
            sourceProposalId: ctx.proposal.id,
            catalogVersion: existing.catalogVersion + 1,
            updatedAt: ctx.now
          })
          .where(and(eq(promos.workspaceId, ctx.workspaceId), eq(promos.id, existing.id)))
      ],
      executedEntityType: 'promo',
      executedEntityId: existing.id,
      bumpCatalog: true,
      bumpPos: false
    }
  }

  if (parsed.promoType === 'percentage' && parsed.discountValue > ctx.limits.maxDiscountPercent) {
    throw new ForbiddenError(
      `Diskon ${parsed.discountValue}% melebihi batas delegasi (${ctx.limits.maxDiscountPercent}%)`
    )
  }
  const promoId = crypto.randomUUID()
  const code = parsed.code ?? `AI-${promoId.slice(0, 6).toUpperCase()}`
  const name = parsed.name ?? `Promo AI ${code}`
  const endsAt = new Date(ctx.now.getTime() + parsed.durationDays * 86_400_000)

  return {
    statements: [
      ctx.db.insert(promos).values({
        id: promoId,
        workspaceId: ctx.workspaceId,
        code,
        name,
        promoType: parsed.promoType,
        discountValue: parsed.discountValue,
        minPurchaseIdr: parsed.minPurchaseIdr,
        startsAt: ctx.now,
        endsAt,
        isActive: true,
        sourceProposalId: ctx.proposal.id,
        createdAt: ctx.now,
        updatedAt: ctx.now
      })
    ],
    executedEntityType: 'promo',
    executedEntityId: promoId,
    bumpCatalog: true,
    bumpPos: false
  }
}

async function buildPoStatements(ctx: BuildExecutionContext): Promise<ExecutionActionDraft> {
  const parsed = poPayloadSchema.parse(ctx.payload)
  const supplier = await findSupplierForExecution(ctx.db, ctx.workspaceId, parsed.supplierId)
  if (!supplier) throw new BadRequestError('Pemasok pada saran belanja stok tidak ditemukan')
  const uniqueProductIds = Array.from(new Set(parsed.items.map((item) => item.productId)))
  if (uniqueProductIds.length !== parsed.items.length) {
    throw new BadRequestError('Bahan atau menu pada saran belanja stok tidak boleh duplikat')
  }
  const foundProducts = await findActiveProductsForExecution(
    ctx.db,
    ctx.workspaceId,
    uniqueProductIds
  )
  if (foundProducts.length !== uniqueProductIds.length) {
    throw new BadRequestError(
      'Sebagian bahan atau menu pada saran belanja stok tidak ditemukan di toko ini'
    )
  }
  const totalIdr = parsed.items.reduce((sum, item) => sum + item.qtyOrdered * item.unitCostIdr, 0)
  if (totalIdr > ctx.limits.maxPoAmountIdr) {
    throw new ForbiddenError(
      `Total belanja stok ${formatIdr(totalIdr)} melebihi batas delegasi jabatan (${formatIdr(ctx.limits.maxPoAmountIdr)})`
    )
  }
  const poId = crypto.randomUUID()
  const dateCompact = ctx.now.toISOString().slice(0, 10).replace(/-/g, '')
  const poNumber = `PO-AI-${dateCompact}-${poId.slice(0, 6).toUpperCase()}`

  const statements: BatchItem<'sqlite'>[] = [
    ctx.db.insert(purchaseOrders).values({
      id: poId,
      workspaceId: ctx.workspaceId,
      poNumber,
      supplierId: parsed.supplierId,
      status: 'issued',
      totalIdr,
      sourceProposalId: ctx.proposal.id,
      approvedBy: ctx.actorId,
      approvedAt: ctx.now,
      notes: parsed.notes ? redactFreeTextPii(parsed.notes) : null,
      createdAt: ctx.now,
      updatedAt: ctx.now
    })
  ]

  for (const item of parsed.items) {
    statements.push(
      ctx.db.insert(purchaseOrderItems).values({
        workspaceId: ctx.workspaceId,
        purchaseOrderId: poId,
        productId: item.productId,
        qtyOrdered: item.qtyOrdered,
        unitCostIdr: item.unitCostIdr,
        subtotalIdr: item.qtyOrdered * item.unitCostIdr,
        createdAt: ctx.now
      })
    )
  }

  return {
    statements,
    executedEntityType: 'purchase_order',
    executedEntityId: poId,
    bumpCatalog: true,
    bumpPos: false
  }
}

export async function buildProposalExecutionPlan(
  ctx: BuildExecutionContext
): Promise<ProposalExecutionPlan> {
  let result: ExecutionActionDraft | { conflict: string }

  switch (ctx.proposal.actionType) {
    case 'price_change_apply':
      result = await buildPriceChangeStatements(ctx)
      break
    case 'stock_adjustment_apply':
      result = await buildStockAdjustStatements(ctx)
      break
    case 'promo_activate':
    case 'promo_draft':
    case 'bundle_draft':
      result = await buildPromoStatements(ctx)
      break
    case 'po_issue':
    case 'po_draft':
      result = await buildPoStatements(ctx)
      break
    case 'customer_blast_simulate':
    case 'customer_followup_draft':
      result = await buildCustomerBlastStatements(ctx)
      break
    case 'expense_categorization':
      result = buildExpenseCategorizationStatements(ctx)
      break
    case 'starter_data_seed':
      result = await buildStarterDataSeedStatements(ctx)
      break
    case 'role_create':
    case 'customer_create':
    case 'cashflow_create':
    case 'calendar_event_create':
      result = (await buildModuleActionStatements(ctx))!
      break
  }

  if ('conflict' in result) return { kind: 'stale_conflict', reason: result.conflict }

  const approvedPayloadJson = JSON.stringify(ctx.payload)
  const approval = ctx.isModified
    ? 'ai_proposal.modified_approved'
    : 'ai_proposal.approved_executed'
  const proposalUpdateStmt = ctx.db
    .update(aiActionProposals)
    .set({
      status: 'executed',
      approvedPayloadJson,
      decidedBy: ctx.actorId,
      decidedAt: ctx.now,
      decisionNote: ctx.decisionNote ?? null,
      executedAt: ctx.now,
      executedEntityType: result.executedEntityType,
      executedEntityId: result.executedEntityId,
      idempotencyKey: ctx.idempotencyKey ?? null,
      updatedAt: ctx.now
    })
    .where(
      and(
        eq(aiActionProposals.workspaceId, ctx.workspaceId),
        eq(aiActionProposals.id, ctx.proposal.id)
      )
    )

  const auditStmt = ctx.db.insert(auditLogs).values({
    workspaceId: ctx.workspaceId,
    requestId: ctx.requestId ?? null,
    eventCategory: 'hitl',
    action: ctx.actorId === null ? 'ai_proposal.auto_executed' : approval,
    entityType: 'ai_action_proposal',
    entityId: ctx.proposal.id,
    actorId: ctx.actorId,
    actorRole: ctx.actorRole,
    initialDraftJson: ctx.proposal.proposedPayloadJson,
    humanDiffJson: ctx.isModified ? approvedPayloadJson : null,
    executionStatus: 'executed',
    occurredAt: ctx.now
  })

  return {
    kind: 'ready',
    statements: [...result.statements, proposalUpdateStmt, auditStmt],
    executedEntityType: result.executedEntityType,
    executedEntityId: result.executedEntityId,
    bumpCatalog: result.bumpCatalog,
    bumpPos: result.bumpPos,
    bumpModules: result.bumpModules
  }
}
