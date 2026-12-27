import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import { promoItems, promos } from '@/server/db/schema'
import { PROMO_TYPES, type PromoType } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import type { BuildExecutionContext, ExecutionActionDraft } from './hitl-execution-ops'
import { findActiveProductsForExecution, findPromoForExecution } from './hitl-execution-queries'

const bundleItemSchema = z.object({
  productId: z.string().min(1),
  requiredQty: z.number().int().min(1).max(20).default(1)
})

const promoPayloadSchema = z.object({
  promoId: z.string().min(1).optional(),
  code: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  promoType: z.enum(PROMO_TYPES).default('percentage'),
  discountValue: z.number().int().min(1).default(10),
  minPurchaseIdr: z.number().int().min(0).default(0),
  durationDays: z.number().int().min(1).max(90).default(7),
  items: z.array(bundleItemSchema).max(10).optional()
})

export function assertDiscountWithinLimit(params: {
  promoType: PromoType
  discountValue: number
  minPurchaseIdr: number
  bundleBaseIdr?: number
  maxDiscountPercent: number
}): void {
  const { promoType, discountValue, minPurchaseIdr, bundleBaseIdr, maxDiscountPercent } = params
  if (promoType === 'percentage') {
    if (discountValue > maxDiscountPercent) {
      throw new ForbiddenError(
        `Diskon ${discountValue}% melebihi batas delegasi (${maxDiscountPercent}%)`
      )
    }
    return
  }
  const baseIdr = bundleBaseIdr && bundleBaseIdr > 0 ? bundleBaseIdr : minPurchaseIdr
  if (baseIdr <= 0) {
    throw new BadRequestError(
      'Diskon nominal wajib memiliki minimum belanja atau isi paket agar batas diskon bisa diperiksa'
    )
  }
  const effectivePercent = Math.round((discountValue / baseIdr) * 1000) / 10
  if (effectivePercent > maxDiscountPercent) {
    throw new ForbiddenError(
      `Diskon ${formatIdr(discountValue)} (${effectivePercent}% dari ${formatIdr(baseIdr)}) melebihi batas delegasi (${maxDiscountPercent}%)`
    )
  }
}

async function validateBundleItems(
  ctx: BuildExecutionContext,
  bundleItems: ReadonlyArray<{ productId: string; requiredQty: number }>,
  promoType: PromoType,
  discountValue: number
): Promise<number> {
  if (bundleItems.length === 0) return 0
  const productIds = Array.from(new Set(bundleItems.map((item) => item.productId)))
  if (productIds.length !== bundleItems.length) {
    throw new BadRequestError('Menu di dalam paket promo tidak boleh duplikat')
  }
  const found = await findActiveProductsForExecution(ctx.db, ctx.workspaceId, productIds)
  if (found.length !== productIds.length) {
    throw new BadRequestError('Sebagian menu pada paket promo tidak ditemukan di toko ini')
  }
  const byId = new Map(found.map((item) => [item.id, item]))
  let bundleBaseIdr = 0
  let totalCostIdr = 0
  for (const item of bundleItems) {
    const product = byId.get(item.productId)
    if (!product) continue
    bundleBaseIdr += product.sellPriceIdr * item.requiredQty
    totalCostIdr += product.costPriceIdr * item.requiredQty
  }
  const netBundlePrice =
    promoType === 'percentage'
      ? bundleBaseIdr - Math.round((bundleBaseIdr * discountValue) / 100)
      : bundleBaseIdr - discountValue
  if (totalCostIdr > 0 && netBundlePrice < totalCostIdr) {
    throw new BadRequestError(
      `Harga paket (${formatIdr(netBundlePrice)}) tidak boleh di bawah total modal (${formatIdr(totalCostIdr)})`
    )
  }
  return bundleBaseIdr
}

export async function buildPromoStatements(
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
    assertDiscountWithinLimit({
      promoType: existing.promoType,
      discountValue: existing.discountValue,
      minPurchaseIdr: existing.minPurchaseIdr,
      maxDiscountPercent: ctx.limits.maxDiscountPercent
    })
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
      executedEntityId: existing.id
    }
  }

  const bundleItems = parsed.items ?? []
  const bundleBaseIdr = await validateBundleItems(
    ctx,
    bundleItems,
    parsed.promoType,
    parsed.discountValue
  )

  const effectivePromoType: PromoType =
    ctx.proposal.actionType === 'bundle_draft' && bundleItems.length > 0
      ? 'bundle'
      : parsed.promoType
  assertDiscountWithinLimit({
    promoType: effectivePromoType,
    discountValue: parsed.discountValue,
    minPurchaseIdr: parsed.minPurchaseIdr,
    bundleBaseIdr: bundleBaseIdr > 0 ? bundleBaseIdr : undefined,
    maxDiscountPercent: ctx.limits.maxDiscountPercent
  })

  const promoId = crypto.randomUUID()
  const code = parsed.code ?? `AI-${promoId.slice(0, 6).toUpperCase()}`
  const name = parsed.name ?? `Promo AI ${code}`
  const endsAt = new Date(ctx.now.getTime() + parsed.durationDays * 86_400_000)

  const statements: BatchItem<'sqlite'>[] = [
    ctx.db.insert(promos).values({
      id: promoId,
      workspaceId: ctx.workspaceId,
      code,
      name,
      promoType: effectivePromoType,
      discountValue: parsed.discountValue,
      minPurchaseIdr: parsed.minPurchaseIdr,
      startsAt: ctx.now,
      endsAt,
      isActive: true,
      sourceProposalId: ctx.proposal.id,
      createdAt: ctx.now,
      updatedAt: ctx.now
    })
  ]

  for (const item of bundleItems) {
    statements.push(
      ctx.db.insert(promoItems).values({
        workspaceId: ctx.workspaceId,
        promoId,
        productId: item.productId,
        requiredQty: item.requiredQty,
        createdAt: ctx.now,
        updatedAt: ctx.now
      })
    )
  }

  return {
    statements,
    executedEntityType: 'promo',
    executedEntityId: promoId
  }
}
