import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import {
  aiActionProposals,
  auditLogs,
  purchaseOrderItems,
  purchaseOrders
} from '@/server/db/schema'
import { formatIdr } from '@/shared/format'
import {
  buildCustomerBlastStatements,
  buildExpenseCategorizationStatements,
  buildPriceChangeStatements,
  buildStockAdjustStatements,
  type BuildExecutionContext,
  type ExecutionActionDraft
} from './hitl-execution-ops'
import { findActiveProductsForExecution, findSupplierForExecution } from './hitl-execution-queries'
import { buildModuleActionStatements } from './hitl-module-execution'
import { redactFreeTextPii } from './hitl-pii-redactor'
import { buildPromoStatements } from './hitl-promo-execution'
import { buildAccessOperationStatements } from './hitl-access-execution'
import { buildSalesOrderStatements } from './hitl-sales-execution'
import { buildRecordChangeStatements } from './hitl-record-change-execution'
import { buildStoreOperationStatements } from './hitl-store-operation-execution'
import { buildCatalogBatchStatements } from './hitl-catalog-batch-execution'
import { buildStarterDataSeedStatements } from './hitl-starter-execution'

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
    executedEntityId: poId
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
    case 'catalog_batch_apply':
      result = await buildCatalogBatchStatements(ctx)
      break
    case 'record_change_apply':
      result = await buildRecordChangeStatements(ctx)
      break
    case 'access_operation_apply':
      result = await buildAccessOperationStatements(ctx)
      break
    case 'sales_order_apply':
      result = await buildSalesOrderStatements(ctx)
      break
    case 'store_operation_apply':
      result = await buildStoreOperationStatements(ctx)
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
    executedEntityId: result.executedEntityId
  }
}
