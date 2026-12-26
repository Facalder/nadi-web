import 'server-only'
import { BadRequestError } from '@/server/api/errors'
import type { listPromoItemsForPromos, listPromosCursor } from './catalog-promo-queries'
import type { listPoItemsForOrders, listPurchaseOrdersCursor } from './catalog-po-queries'
import type { listIngredientsForProducts, listProductsCursor } from './catalog-product-queries'
import type { listSuppliersCursor } from './catalog-supplier-queries'
import type {
  ProductDto,
  ProductIngredientDto,
  PromoDto,
  PromoItemDto,
  PurchaseOrderDto,
  PurchaseOrderItemDto,
  SupplierDto
} from './catalog.types'

type ProductRow = Awaited<ReturnType<typeof listProductsCursor>>[number]
type SupplierRow = Awaited<ReturnType<typeof listSuppliersCursor>>[number]
type PromoRow = Awaited<ReturnType<typeof listPromosCursor>>[number]
type PoRow = Awaited<ReturnType<typeof listPurchaseOrdersCursor>>[number]
type IngRow = Awaited<ReturnType<typeof listIngredientsForProducts>>[number]
type PromoItemRow = Awaited<ReturnType<typeof listPromoItemsForPromos>>[number]
type PoItemRow = Awaited<ReturnType<typeof listPoItemsForOrders>>[number]

export function mapProductDto(
  row: ProductRow,
  ingredients: ProductIngredientDto[],
  optionGroupIds: string[],
  canSeeCost: boolean
): ProductDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    sku: row.sku,
    name: row.name,
    category: row.category,
    imageUrl: row.imageUrl,
    itemType: row.itemType,
    unit: row.unit,
    requiresKitchen: row.requiresKitchen,
    sellPriceIdr: row.sellPriceIdr,
    costPriceIdr: canSeeCost ? row.costPriceIdr : null,
    stockQty: row.stockQty,
    availableQty: row.availableQty,
    minStockThreshold: row.minStockThreshold,
    maxStockThreshold: row.maxStockThreshold,
    isActive: row.isActive,
    catalogVersion: row.catalogVersion,
    ingredients,
    optionGroupIds,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function groupIngredientsByProduct(rows: IngRow[]): Map<string, ProductIngredientDto[]> {
  const map = new Map<string, ProductIngredientDto[]>()
  for (const row of rows) {
    const list = map.get(row.productId) ?? []
    list.push({
      id: row.id,
      ingredientId: row.ingredientId,
      ingredientName: row.ingredientName,
      unit: row.unit,
      qtyRequired: row.qtyRequired
    })
    map.set(row.productId, list)
  }
  return map
}

export function mapSupplierDto(row: SupplierRow): SupplierDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    contactName: row.contactName,
    phone: row.phone,
    email: row.email,
    leadTimeDays: row.leadTimeDays,
    notes: row.notes,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function mapPromoDto(row: PromoRow, items: PromoItemDto[]): PromoDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    code: row.code,
    name: row.name,
    promoType: row.promoType,
    discountValue: row.discountValue,
    minPurchaseIdr: row.minPurchaseIdr,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    isActive: row.isActive,
    catalogVersion: row.catalogVersion,
    items,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function groupPromoItems(rows: PromoItemRow[]): Map<string, PromoItemDto[]> {
  const map = new Map<string, PromoItemDto[]>()
  for (const row of rows) {
    const list = map.get(row.promoId) ?? []
    list.push({
      id: row.id,
      productId: row.productId,
      productName: row.productName,
      requiredQty: row.requiredQty
    })
    map.set(row.promoId, list)
  }
  return map
}

export function mapPurchaseOrderDto(row: PoRow, items: PurchaseOrderItemDto[]): PurchaseOrderDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    poNumber: row.poNumber,
    supplierId: row.supplierId,
    supplierName: row.supplierName,
    status: row.status,
    totalIdr: row.totalIdr,
    expectedAt: row.expectedAt?.toISOString() ?? null,
    receivedAt: row.receivedAt?.toISOString() ?? null,
    notes: row.notes,
    items,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export function groupPoItems(rows: PoItemRow[]): Map<string, PurchaseOrderItemDto[]> {
  const map = new Map<string, PurchaseOrderItemDto[]>()
  for (const row of rows) {
    const list = map.get(row.purchaseOrderId) ?? []
    list.push({
      id: row.id,
      productId: row.productId,
      productName: row.productName,
      qtyOrdered: row.qtyOrdered,
      unitCostIdr: row.unitCostIdr,
      subtotalIdr: row.subtotalIdr
    })
    map.set(row.purchaseOrderId, list)
  }
  return map
}

export function parsePromoDates(
  startsRaw: string,
  endsRaw: string
): { startsAt: Date; endsAt: Date } {
  const startsAt = new Date(startsRaw)
  const endsAt = new Date(endsRaw)
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    throw new BadRequestError('Tanggal berlaku promo tidak valid')
  }
  if (endsAt <= startsAt) {
    throw new BadRequestError('Tanggal berakhir promo harus setelah tanggal mulai')
  }
  return { startsAt, endsAt }
}

export function normalizeSku(raw: string | null | undefined): string | null | undefined {
  if (raw === undefined) {
    return undefined
  }
  const trimmed = raw?.trim().toUpperCase() ?? ''
  return trimmed.length > 0 ? trimmed : null
}
