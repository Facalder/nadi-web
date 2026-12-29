import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { BadRequestError } from '@/server/api/errors'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import {
  cashflowEntries,
  customerMessageSimulations,
  products,
  stockMovements
} from '@/server/db/schema'
import { APP_CONSTANTS } from '@/shared/constants'
import { CASHFLOW_CATEGORIES, type AiActionType } from '@/shared/enums'
import type { Permission } from '@/shared/permissions'
import { fillCustomerName } from '@/shared/whatsapp'
import { findContactableCustomer, findProductForExecution } from './hitl-execution-queries'
import { isSafePriceChange } from './hitl-model-output'
import { redactFreeTextPii } from './hitl-pii-redactor'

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
  actorId: string | null
  actorRole: string
  actorPermissions?: readonly Permission[]
  limits: { maxPoAmountIdr: number; maxDiscountPercent: number }
  isModified: boolean
  decisionNote?: string
  idempotencyKey?: string
  requestId?: string
  now: Date
  runtime?: { actor: AuthActor; bindings: RuntimeBindings }
}

export type ExecutionActionDraft = {
  statements: BatchItem<'sqlite'>[]
  executedEntityType: string
  executedEntityId: string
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
  const maxPriceChangePercent = getServerEnv(ctx.runtime?.bindings).AI_MAX_PRICE_CHANGE_PERCENT
  if (!isSafePriceChange(product, parsed.newSellPriceIdr, maxPriceChangePercent)) {
    throw new BadRequestError(
      `Lewat asisten, harga hanya boleh berubah paling banyak ${maxPriceChangePercent}% dan tidak di bawah harga modal. Ubah di halaman menu kalau perlu lebih.`
    )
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
    executedEntityId: product.id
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
    executedEntityId: product.id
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
  const since = new Date(ctx.now.getTime() - APP_CONSTANTS.FOLLOW_UP_GAP_DAYS * 86_400_000)
  const found = await Promise.all(
    Array.from(codes, (code) => findContactableCustomer(ctx.db, ctx.workspaceId, code, since))
  )
  const targets = found.filter((customer) => customer !== null)
  if (targets.length === 0) {
    throw new BadRequestError(
      'Pelanggan ini tidak bisa dikirimi pesan. Mungkin ditandai jangan dihubungi atau baru saja dikirimi.'
    )
  }
  const template = redactFreeTextPii(parsed.messageTemplate)
  const messages = targets.map((customer) => ({
    id: crypto.randomUUID(),
    workspaceId: ctx.workspaceId,
    proposalId: ctx.proposal.id,
    customerId: customer.id,
    channel: 'whatsapp_link' as const,
    renderedMessage: fillCustomerName(template, customer.fullName),
    status: 'draft' as const,
    createdAt: ctx.now,
    updatedAt: ctx.now
  }))

  return {
    statements: messages.map((message) =>
      ctx.db.insert(customerMessageSimulations).values(message)
    ),
    executedEntityType: 'customer_message_simulation',
    executedEntityId: messages[0].id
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
    executedEntityId: parsed.cashflowEntryId
  }
}
