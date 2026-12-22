import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { BadRequestError } from '@/server/api/errors'
import type { AppDatabase } from '@/server/db/client'
import {
  cashflowEntries,
  customerMessageSimulations,
  products,
  stockMovements
} from '@/server/db/schema'
import { CASHFLOW_CATEGORIES, type AiActionType } from '@/shared/enums'
import { redactFreeTextPii } from './hitl-pii-redactor'
import { findProductForExecution, resolveCustomersByMaskCodes } from './hitl-scan-queries'

const priceChangeSchema = z.object({
  productId: z.string().min(1),
  newSellPriceIdr: z.number().int().min(1),
  expectedCatalogVersion: z.number().int().min(1).optional()
})

const stockAdjustmentSchema = z.object({
  productId: z.string().min(1),
  qtyDelta: z
    .number()
    .int()
    .refine((v) => v !== 0, 'Perubahan stok tidak boleh 0'),
  expectedCatalogVersion: z.number().int().min(1).optional()
})

const customerBlastSchema = z.object({
  targetMaskCodes: z.array(z.string().min(1)).max(50).optional(),
  customerMaskCode: z.string().min(1).optional(),
  messageTemplate: z.string().trim().min(3).max(800)
})

const expenseCategorySchema = z.object({
  cashflowEntryId: z.string().min(1),
  category: z.enum(CASHFLOW_CATEGORIES)
})

export type BuildExecutionContext = {
  db: AppDatabase
  workspaceId: string
  proposal: {
    id: string
    actionType: AiActionType
    expectedTargetVersion: number | null
    proposedPayloadJson: string
  }
  payload: Record<string, unknown>
  actorId: string
  actorRole: string
  limits: { maxPoAmountIdr: number; maxDiscountPercent: number }
  isModified: boolean
  decisionNote?: string
  idempotencyKey?: string
  requestId?: string
  now: Date
}

export type ExecutionActionDraft = {
  statements: BatchItem<'sqlite'>[]
  executedEntityType: string
  executedEntityId: string
  bumpCatalog: boolean
  bumpPos: boolean
}

export async function buildPriceChangeStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft | { conflict: string }> {
  const parsed = priceChangeSchema.parse(ctx.payload)
  const product = await findProductForExecution(ctx.db, ctx.workspaceId, parsed.productId)
  if (!product) {
    throw new BadRequestError('Produk target perubahan harga tidak ditemukan')
  }
  const expectedVer = ctx.proposal.expectedTargetVersion ?? parsed.expectedCatalogVersion
  if (expectedVer !== undefined && expectedVer !== null && product.catalogVersion !== expectedVer) {
    return {
      conflict: `catalogVersion berubah (${expectedVer} -> ${product.catalogVersion})`
    }
  }
  return {
    statements: [
      ctx.db
        .update(products)
        .set({
          sellPriceIdr: parsed.newSellPriceIdr,
          catalogVersion: product.catalogVersion + 1,
          updatedAt: ctx.now
        })
        .where(and(eq(products.workspaceId, ctx.workspaceId), eq(products.id, product.id)))
    ],
    executedEntityType: 'product',
    executedEntityId: product.id,
    bumpCatalog: true,
    bumpPos: false
  }
}

export async function buildStockAdjustStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft | { conflict: string }> {
  const parsed = stockAdjustmentSchema.parse(ctx.payload)
  const product = await findProductForExecution(ctx.db, ctx.workspaceId, parsed.productId)
  if (!product) {
    throw new BadRequestError('Produk target penyesuaian stok tidak ditemukan')
  }
  const expectedVer = ctx.proposal.expectedTargetVersion ?? parsed.expectedCatalogVersion
  if (expectedVer !== undefined && expectedVer !== null && product.catalogVersion !== expectedVer) {
    return {
      conflict: `catalogVersion berubah (${expectedVer} -> ${product.catalogVersion})`
    }
  }
  const qtyAfter = product.stockQty + parsed.qtyDelta
  if (qtyAfter < 0) {
    throw new BadRequestError('Stok akhir tidak boleh bernilai negatif')
  }
  return {
    statements: [
      ctx.db
        .update(products)
        .set({ stockQty: qtyAfter, updatedAt: ctx.now })
        .where(and(eq(products.workspaceId, ctx.workspaceId), eq(products.id, product.id))),
      ctx.db.insert(stockMovements).values({
        workspaceId: ctx.workspaceId,
        productId: product.id,
        movementType: 'ai_approved_adjustment',
        qtyDelta: parsed.qtyDelta,
        qtyAfter,
        referenceType: 'ai_action_proposal',
        referenceId: ctx.proposal.id,
        actorId: ctx.actorId,
        createdAt: ctx.now
      })
    ],
    executedEntityType: 'product',
    executedEntityId: product.id,
    bumpCatalog: true,
    bumpPos: false
  }
}

export async function buildCustomerBlastStatements(
  ctx: BuildExecutionContext
): Promise<ExecutionActionDraft> {
  const parsed = customerBlastSchema.parse(ctx.payload)
  const codes = new Set<string>(parsed.targetMaskCodes ?? [])
  if (parsed.customerMaskCode) {
    codes.add(parsed.customerMaskCode)
  }
  const resolved = await resolveCustomersByMaskCodes(ctx.db, ctx.workspaceId, Array.from(codes))
  const cleanMessage = redactFreeTextPii(parsed.messageTemplate)
  const targetCustomers = resolved.length > 0 ? resolved : [{ id: null as string | null }]
  const simIds: string[] = []
  const statements: BatchItem<'sqlite'>[] = []

  for (const target of targetCustomers) {
    const simId = crypto.randomUUID()
    simIds.push(simId)
    statements.push(
      ctx.db.insert(customerMessageSimulations).values({
        id: simId,
        workspaceId: ctx.workspaceId,
        proposalId: ctx.proposal.id,
        customerId: target.id,
        channel: 'whatsapp_simulation',
        renderedMessage: cleanMessage,
        status: 'simulated_sent',
        simulatedAt: ctx.now,
        createdAt: ctx.now,
        updatedAt: ctx.now
      })
    )
  }

  return {
    statements,
    executedEntityType: 'customer_message_simulation',
    executedEntityId: simIds[0] ?? ctx.proposal.id,
    bumpCatalog: false,
    bumpPos: false
  }
}

export function buildExpenseCategorizationStatements(
  ctx: BuildExecutionContext
): ExecutionActionDraft {
  const parsed = expenseCategorySchema.parse(ctx.payload)
  return {
    statements: [
      ctx.db
        .update(cashflowEntries)
        .set({
          category: parsed.category,
          sourceProposalId: ctx.proposal.id,
          updatedAt: ctx.now
        })
        .where(
          and(
            eq(cashflowEntries.workspaceId, ctx.workspaceId),
            eq(cashflowEntries.id, parsed.cashflowEntryId)
          )
        )
    ],
    executedEntityType: 'cashflow_entry',
    executedEntityId: parsed.cashflowEntryId,
    bumpCatalog: false,
    bumpPos: true
  }
}
