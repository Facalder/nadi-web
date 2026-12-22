import 'server-only'
import { BadRequestError } from '@/server/api/errors'
import type { PromoType, StockMovementType } from '@/shared/enums'
import type { listCashflowCursor } from './pos-cashflow-mutations'
import type {
  listTransactionItemsForOrders,
  listTransactionsCursor,
  loadCheckoutContext
} from './pos-queries'
import type { listShiftsCursor } from './pos-shift-queries'
import type {
  CashflowEntryDto,
  PosShiftDto,
  PosTransactionDto,
  PosTransactionItemDto
} from './pos.types'

type ShiftRow = Awaited<ReturnType<typeof listShiftsCursor>>[number]
type TxRow = Awaited<ReturnType<typeof listTransactionsCursor>>[number]
type TxItemRow = Awaited<ReturnType<typeof listTransactionItemsForOrders>>[number]
type CashflowRow = Awaited<ReturnType<typeof listCashflowCursor>>[number]
type CheckoutCtx = Awaited<ReturnType<typeof loadCheckoutContext>>

export function mapShiftDto(row: ShiftRow): PosShiftDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    openedBy: row.openedBy,
    closedBy: row.closedBy,
    status: row.status,
    openingCashIdr: row.openingCashIdr,
    expectedCashIdr: row.expectedCashIdr,
    actualCashIdr: row.actualCashIdr,
    varianceIdr: row.varianceIdr,
    notes: row.notes,
    openedAt: row.openedAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null
  }
}

export function groupTxItems(rows: TxItemRow[]): Map<string, PosTransactionItemDto[]> {
  const map = new Map<string, PosTransactionItemDto[]>()
  for (const row of rows) {
    const list = map.get(row.transactionId) ?? []
    list.push({
      id: row.id,
      productId: row.productId,
      productNameSnapshot: row.productNameSnapshot,
      qty: row.qty,
      unitPriceIdr: row.unitPriceIdr,
      unitCostIdr: row.unitCostIdr,
      discountIdr: row.discountIdr,
      lineTotalIdr: row.lineTotalIdr
    })
    map.set(row.transactionId, list)
  }
  return map
}

export function mapTransactionDto(row: TxRow, items: PosTransactionItemDto[]): PosTransactionDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    shiftId: row.shiftId,
    receiptNo: row.receiptNo,
    cashierId: row.cashierId,
    customerId: row.customerId,
    appliedPromoId: row.appliedPromoId,
    orderType: row.orderType,
    fulfillmentStatus: row.fulfillmentStatus,
    paymentMethod: row.paymentMethod,
    subtotalIdr: row.subtotalIdr,
    discountIdr: row.discountIdr,
    totalIdr: row.totalIdr,
    amountPaidIdr: row.amountPaidIdr,
    changeIdr: row.changeIdr,
    status: row.status,
    voidReason: row.voidReason,
    voidedAt: row.voidedAt?.toISOString() ?? null,
    entrySource: row.entrySource,
    notes: row.notes,
    transactedAt: row.transactedAt.toISOString(),
    items
  }
}

export function mapCashflowDto(row: CashflowRow): CashflowEntryDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    entryType: row.entryType,
    category: row.category,
    description: row.description,
    amountIdr: row.amountIdr,
    occurredAt: row.occurredAt.toISOString(),
    entrySource: row.entrySource,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString()
  }
}

export function computePromoDiscount(params: {
  subtotalIdr: number
  promo: {
    promoType: PromoType
    discountValue: number
    minPurchaseIdr: number
    startsAt: Date
    endsAt: Date
    isActive: boolean
  }
  requiredItems: Array<{ productId: string; requiredQty: number }>
  cartQtyMap: Map<string, number>
  now: Date
}): number {
  const { promo, subtotalIdr, requiredItems, cartQtyMap, now } = params
  if (!promo.isActive || now < promo.startsAt || now > promo.endsAt) {
    throw new BadRequestError('Promo tidak aktif atau di luar masa berlaku', 'PROMO_INACTIVE')
  }
  if (subtotalIdr < promo.minPurchaseIdr) {
    throw new BadRequestError(
      'Total belanja belum memenuhi syarat minimum promo',
      'PROMO_MIN_PURCHASE'
    )
  }
  for (const reqItem of requiredItems) {
    if ((cartQtyMap.get(reqItem.productId) ?? 0) < reqItem.requiredQty) {
      throw new BadRequestError(
        'Produk dalam keranjang belum memenuhi syarat promo',
        'PROMO_ITEMS_UNMET'
      )
    }
  }
  if (promo.promoType === 'percentage') {
    return Math.min(subtotalIdr, Math.floor((subtotalIdr * promo.discountValue) / 100))
  }
  return Math.min(subtotalIdr, promo.discountValue)
}

export function buildCheckoutPlan(params: {
  ctx: CheckoutCtx
  cartQtyMap: Map<string, number>
  amountPaidIdr: number
  now: Date
}) {
  const productMap = new Map(params.ctx.products.map((p) => [p.id, p]))
  const ingByProduct = new Map<string, CheckoutCtx['ingredients']>()
  for (const ing of params.ctx.ingredients) {
    const list = ingByProduct.get(ing.productId) ?? []
    list.push(ing)
    ingByProduct.set(ing.productId, list)
  }

  let subtotalIdr = 0
  let requiresKitchen = false
  const drafts: Array<{
    productId: string
    productNameSnapshot: string
    qty: number
    unitPriceIdr: number
    unitCostIdr: number
    grossIdr: number
  }> = []
  const stockAgg = new Map<
    string,
    { baseQty: number; delta: number; minThreshold: number; movementType: StockMovementType }
  >()

  for (const [productId, qty] of params.cartQtyMap.entries()) {
    const prod = productMap.get(productId)
    if (!prod || !prod.isActive) {
      throw new BadRequestError('Sebagian produk tidak ditemukan atau sedang nonaktif')
    }
    if (prod.requiresKitchen) {
      requiresKitchen = true
    }
    const grossIdr = prod.sellPriceIdr * qty
    subtotalIdr += grossIdr
    drafts.push({
      productId: prod.id,
      productNameSnapshot: prod.name,
      qty,
      unitPriceIdr: prod.sellPriceIdr,
      unitCostIdr: prod.costPriceIdr,
      grossIdr
    })
    const recipe = ingByProduct.get(prod.id) ?? []
    if (recipe.length > 0) {
      for (const ing of recipe) {
        const prev = stockAgg.get(ing.ingredientId)
        stockAgg.set(ing.ingredientId, {
          baseQty: prev?.baseQty ?? ing.ingredientStockQty,
          delta: (prev?.delta ?? 0) - ing.qtyRequired * qty,
          minThreshold: ing.ingredientMinStock,
          movementType: 'pos_recipe_sale'
        })
      }
    } else {
      const prev = stockAgg.get(prod.id)
      stockAgg.set(prod.id, {
        baseQty: prev?.baseQty ?? prod.stockQty,
        delta: (prev?.delta ?? 0) - qty,
        minThreshold: prod.minStockThreshold,
        movementType: 'pos_sale'
      })
    }
  }

  const discountIdr = params.ctx.promo
    ? computePromoDiscount({
        subtotalIdr,
        promo: params.ctx.promo,
        requiredItems: params.ctx.promoItems,
        cartQtyMap: params.cartQtyMap,
        now: params.now
      })
    : 0
  const totalIdr = Math.max(0, subtotalIdr - discountIdr)
  if (params.amountPaidIdr < totalIdr) {
    throw new BadRequestError('Nominal bayar kurang dari total tagihan', 'INSUFFICIENT_PAYMENT')
  }

  let allocatedDiscount = 0
  const items = drafts.map((line, index) => {
    const isLast = index === drafts.length - 1
    const itemDiscount =
      subtotalIdr === 0
        ? 0
        : isLast
          ? discountIdr - allocatedDiscount
          : Math.floor((line.grossIdr * discountIdr) / subtotalIdr)
    allocatedDiscount += itemDiscount
    return {
      productId: line.productId,
      productNameSnapshot: line.productNameSnapshot,
      qty: line.qty,
      unitPriceIdr: line.unitPriceIdr,
      unitCostIdr: line.unitCostIdr,
      discountIdr: itemDiscount,
      lineTotalIdr: Math.max(0, line.grossIdr - itemDiscount)
    }
  })

  const stockDeductions = Array.from(stockAgg.entries()).map(([productId, item]) => ({
    productId,
    qtyDelta: item.delta,
    qtyAfter: item.baseQty + item.delta,
    movementType: item.movementType,
    isLow: item.baseQty + item.delta <= item.minThreshold
  }))

  return { subtotalIdr, discountIdr, totalIdr, requiresKitchen, items, stockDeductions }
}

export const ALLOWED_KITCHEN_TRANSITIONS: Record<string, string[]> = {
  queued: ['preparing', 'ready', 'completed'],
  preparing: ['ready', 'completed'],
  ready: ['completed']
}
