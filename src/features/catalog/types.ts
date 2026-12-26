import type {
  ProductItemType,
  ProductUnit,
  PromoType,
  PurchaseOrderStatus,
  StockMovementType
} from '@/shared/enums'

export type RecipeIngredient = {
  ingredientId: string
  qtyRequired: number
}

export type StockMovement = {
  id: string
  movementType: StockMovementType
  qtyDelta: number
  qtyAfter: number
  note: string | null
  actorName: string | null
  createdAt: string
}

export type MenuOptionGroup = {
  id: string
  name: string
  minSelect: number
  maxSelect: number
  productCount: number
  options: Array<{
    id: string
    name: string
    priceDeltaIdr: number
    isActive: boolean
    ingredientId: string | null
    ingredientName: string | null
    ingredientUnit: ProductUnit | null
    ingredientQty: number | null
  }>
}

export type ProductItem = {
  id: string
  sku: string | null
  name: string
  category: string
  imageUrl: string | null
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  sellPriceIdr: number
  costPriceIdr: number | null
  stockQty: number
  availableQty: number
  minStockThreshold: number
  maxStockThreshold: number | null
  ingredients: RecipeIngredient[]
  optionGroupIds: string[]
  isActive: boolean
  updatedAt: string
}

export type ProductCategory = {
  id: string
  name: string
  sortOrder: number
  productCount: number
}

export type SupplierItem = {
  id: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  leadTimeDays: number
  notes: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
}

export type PromoItem = {
  id: string
  code: string
  name: string
  promoType: PromoType
  discountValue: number
  minPurchaseIdr: number
  startsAt: string
  endsAt: string
  isActive: boolean
}

export type PurchaseOrderEntry = {
  id: string
  poNumber: string
  supplierId: string
  supplierName: string
  status: PurchaseOrderStatus
  totalIdr: number
  expectedAt: string | null
  receivedAt: string | null
  notes: string | null
  items: Array<{
    id: string
    productId: string
    productName: string
    qtyOrdered: number
    unitCostIdr: number
    subtotalIdr: number
  }>
  createdAt: string
}

export type ProductSavePayload = {
  sku?: string | null
  name: string
  category: string
  imageUrl?: string | null
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  sellPriceIdr: number
  costPriceIdr: number
  stockQty?: number
  minStockThreshold: number
  maxStockThreshold: number | null
  ingredients: RecipeIngredient[]
  optionGroupIds: string[]
  isActive: boolean
}

export type SupplierSavePayload = {
  name: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  leadTimeDays: number
  notes?: string | null
  address?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type PromoSavePayload = {
  code: string
  name: string
  promoType: PromoType
  discountValue: number
  minPurchaseIdr: number
  startsAt: string
  endsAt: string
  isActive: boolean
}

export type CreatePoPayload = {
  supplierId: string
  issueNow: boolean
  expectedAt?: string | null
  notes?: string | null
  items: Array<{ productId: string; qtyOrdered: number; unitCostIdr: number }>
}
