import 'server-only'
import { BadRequestError, ConflictError } from '@/server/api/errors'
import type { PosOrderType, PromoType, StockMovementType } from '@/shared/enums'
import type { MenuOptionSnapshot } from '@/shared/menu-options'
import { describeShortages, type StockShortage } from '@/shared/pos-stock'
import { computePosTotals } from '@/shared/pos-totals'
import type { CheckoutOptionGroup } from './pos-option-queries'
import type { loadCheckoutContext } from './pos-queries'
import type { PosCheckoutItemInput } from './pos.types'

type CheckoutCtx = Awaited<ReturnType<typeof loadCheckoutContext>> & {
  optionGroups: CheckoutOptionGroup[]
}
type CheckoutOption = CheckoutOptionGroup['options'][number]

type DraftLine = {
  productId: string
  productNameSnapshot: string
  options: MenuOptionSnapshot[]
  note: string | null
  qty: number
  unitPriceIdr: number
  unitCostIdr: number
}

type StockUse = {
  name: string
  unit: string
  baseQty: number
  delta: number
  minThreshold: number
  movementType: StockMovementType
  menuIds: Set<string>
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

function resolveLineOptions(
  productName: string,
  groups: CheckoutOptionGroup[],
  optionIds: string[]
): Array<{ groupName: string; option: CheckoutOption }> {
  const remaining = new Set(optionIds)
  const picked = groups.flatMap((group) => {
    const options = group.options.filter((option) => remaining.delete(option.id))
    if (options.length < group.minSelect || options.length > group.maxSelect) {
      throw new BadRequestError(
        `Pilihan ${group.name} untuk ${productName} belum sesuai. Pilih ${group.minSelect} sampai ${group.maxSelect}.`,
        'MENU_OPTION_INVALID'
      )
    }
    return options.map((option) => ({ groupName: group.name, option }))
  })
  if (remaining.size > 0) {
    throw new BadRequestError(
      `Sebagian pilihan untuk ${productName} sudah tidak tersedia. Pilih ulang menunya.`,
      'MENU_OPTION_INVALID'
    )
  }
  return picked
}

function createStockLedger() {
  const uses = new Map<string, StockUse>()
  return {
    use(
      productId: string,
      qty: number,
      menuId: string,
      item: Omit<StockUse, 'delta' | 'menuIds'>
    ): void {
      const previous = uses.get(productId)
      const delta = (previous?.delta ?? 0) - qty
      uses.set(productId, {
        ...item,
        delta,
        menuIds: (previous?.menuIds ?? new Set<string>()).add(menuId)
      })
    },
    toShortages: (): StockShortage[] =>
      Array.from(uses.entries())
        .filter(([, item]) => item.baseQty + item.delta < 0)
        .map(([productId, item]) => ({
          productId,
          name: item.name,
          unit: item.unit,
          available: Math.max(0, item.baseQty),
          needed: -item.delta,
          menuIds: Array.from(item.menuIds)
        })),
    toDeductions: () =>
      Array.from(uses.entries()).map(([productId, item]) => ({
        productId,
        qtyDelta: item.delta,
        qtyAfter: item.baseQty + item.delta,
        movementType: item.movementType,
        isLow: item.baseQty + item.delta <= item.minThreshold
      }))
  }
}

function allocateDiscount(drafts: DraftLine[], subtotalIdr: number, discountIdr: number) {
  let allocated = 0
  return drafts.map((line, index) => {
    const grossIdr = line.unitPriceIdr * line.qty
    const isLast = index === drafts.length - 1
    const itemDiscount =
      subtotalIdr === 0
        ? 0
        : isLast
          ? discountIdr - allocated
          : Math.floor((grossIdr * discountIdr) / subtotalIdr)
    allocated += itemDiscount
    return {
      ...line,
      discountIdr: itemDiscount,
      lineTotalIdr: Math.max(0, grossIdr - itemDiscount)
    }
  })
}

function buildDraftLines(ctx: CheckoutCtx, lines: PosCheckoutItemInput[]) {
  const productMap = new Map(ctx.products.map((product) => [product.id, product]))
  const ledger = createStockLedger()
  let requiresKitchen = false

  const drafts = lines.map((line): DraftLine => {
    const prod = productMap.get(line.productId)
    if (!prod || !prod.isActive) {
      throw new BadRequestError('Sebagian produk tidak ditemukan atau sedang nonaktif')
    }
    if (prod.archivedAt) {
      throw new BadRequestError(`${prod.name} sudah diarsipkan dan tidak bisa dijual`)
    }
    if (prod.itemType === 'raw_material') {
      throw new BadRequestError(`${prod.name} adalah bahan baku dan tidak bisa dijual di kasir`)
    }
    requiresKitchen ||= prod.requiresKitchen
    const picked = resolveLineOptions(
      prod.name,
      ctx.optionGroups.filter((group) => group.productId === prod.id),
      line.optionIds ?? []
    )

    const recipe = ctx.ingredients.filter((item) => item.productId === prod.id)
    if (recipe.length === 0) {
      ledger.use(prod.id, line.qty, prod.id, {
        name: prod.name,
        unit: prod.unit,
        baseQty: prod.stockQty,
        minThreshold: prod.minStockThreshold,
        movementType: 'pos_sale'
      })
    }
    for (const item of recipe) {
      ledger.use(item.ingredientId, item.qtyRequired * line.qty, prod.id, {
        name: item.ingredientName,
        unit: item.ingredientUnit,
        baseQty: item.ingredientStockQty,
        minThreshold: item.ingredientMinStock,
        movementType: 'pos_recipe_sale'
      })
    }
    for (const { option } of picked) {
      if (!option.ingredient) continue
      ledger.use(option.ingredient.id, option.ingredient.qty * line.qty, prod.id, {
        name: option.ingredient.name,
        unit: option.ingredient.unit,
        baseQty: option.ingredient.stockQty,
        minThreshold: option.ingredient.minStockThreshold,
        movementType: 'pos_recipe_sale'
      })
    }

    return {
      productId: prod.id,
      productNameSnapshot: prod.name,
      options: picked.map(({ groupName, option }) => ({
        groupName,
        name: option.name,
        priceDeltaIdr: option.priceDeltaIdr
      })),
      note: line.note?.trim() || null,
      qty: line.qty,
      unitPriceIdr:
        prod.sellPriceIdr + picked.reduce((sum, { option }) => sum + option.priceDeltaIdr, 0),
      unitCostIdr:
        prod.costPriceIdr +
        picked.reduce(
          (sum, { option }) =>
            sum + (option.ingredient ? option.ingredient.costPriceIdr * option.ingredient.qty : 0),
          0
        )
    }
  })
  return {
    drafts,
    requiresKitchen,
    stockDeductions: ledger.toDeductions(),
    shortages: ledger.toShortages()
  }
}

export function findStockShortages(
  ctx: CheckoutCtx,
  lines: PosCheckoutItemInput[]
): StockShortage[] {
  return buildDraftLines(ctx, lines).shortages
}

export function buildCheckoutPlan(params: {
  ctx: CheckoutCtx
  lines: PosCheckoutItemInput[]
  orderType: PosOrderType
  amountPaidIdr: number
  now: Date
}) {
  const { drafts, requiresKitchen, stockDeductions, shortages } = buildDraftLines(
    params.ctx,
    params.lines
  )
  if (shortages.length > 0) {
    throw new ConflictError(describeShortages(shortages), 'INSUFFICIENT_STOCK')
  }
  const subtotalIdr = drafts.reduce((sum, line) => sum + line.unitPriceIdr * line.qty, 0)
  const cartQtyMap = new Map<string, number>()
  for (const line of params.lines) {
    cartQtyMap.set(line.productId, (cartQtyMap.get(line.productId) ?? 0) + line.qty)
  }
  const discountIdr = params.ctx.promo
    ? computePromoDiscount({
        subtotalIdr,
        promo: params.ctx.promo,
        requiredItems: params.ctx.promoItems,
        cartQtyMap,
        now: params.now
      })
    : 0
  const totals = computePosTotals({
    subtotalIdr,
    discountIdr,
    orderType: params.orderType,
    taxRateBps: params.ctx.taxRateBps,
    serviceRateBps: params.ctx.serviceRateBps
  })
  if (params.amountPaidIdr < totals.totalIdr) {
    throw new BadRequestError('Nominal bayar kurang dari total tagihan', 'INSUFFICIENT_PAYMENT')
  }
  return {
    subtotalIdr,
    discountIdr,
    ...totals,
    requiresKitchen,
    items: allocateDiscount(drafts, subtotalIdr, discountIdr),
    stockDeductions
  }
}
