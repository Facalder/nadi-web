import 'server-only'
import type {
  ProductItemType,
  ProductUnit,
  PromoType,
  PurchaseOrderStatus,
  StockMovementType
} from '@/shared/enums'

export type ProductIngredientInput = {
  ingredientId: string
  qtyRequired: number
}

export type ProductIngredientDto = {
  id: string
  ingredientId: string
  ingredientName: string
  unit: ProductUnit
  qtyRequired: number
}

export type ProductDto = {
  id: string
  workspaceId: string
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
  isActive: boolean
  catalogVersion: number
  ingredients: ProductIngredientDto[]
  optionGroupIds: string[]
  createdAt: string
  updatedAt: string
}

export type MenuOptionDto = {
  id: string
  name: string
  priceDeltaIdr: number
  isActive: boolean
  ingredientId: string | null
  ingredientName: string | null
  ingredientUnit: ProductUnit | null
  ingredientQty: number | null
  availableQty: number | null
}

export type MenuOptionGroupDto = {
  id: string
  name: string
  minSelect: number
  maxSelect: number
  productCount: number
  options: MenuOptionDto[]
}

export type StockMovementDto = {
  id: string
  movementType: StockMovementType
  qtyDelta: number
  qtyAfter: number
  note: string | null
  actorName: string | null
  createdAt: string
}

export type ProductCategoryDto = {
  id: string
  name: string
  sortOrder: number
  productCount: number
}

export type CreateProductInput = {
  sku?: string | null
  name: string
  category?: string
  imageUrl?: string | null
  itemType?: ProductItemType
  unit?: ProductUnit
  requiresKitchen?: boolean
  sellPriceIdr: number
  costPriceIdr?: number
  stockQty?: number
  minStockThreshold?: number
  maxStockThreshold?: number | null
  isActive?: boolean
  ingredients?: ProductIngredientInput[]
  optionGroupIds?: string[]
}

export type UpdateProductInput = {
  sku?: string | null
  name?: string
  category?: string
  imageUrl?: string | null
  itemType?: ProductItemType
  unit?: ProductUnit
  requiresKitchen?: boolean
  sellPriceIdr?: number
  costPriceIdr?: number
  minStockThreshold?: number
  maxStockThreshold?: number | null
  isActive?: boolean
  ingredients?: ProductIngredientInput[]
  optionGroupIds?: string[]
}

export type AdjustStockInput = {
  qtyDelta: number
  reason?: string
}

export type ListProductsQuery = {
  cursor?: string
  limit?: number
  q?: string
  category?: string
  itemType?: ProductItemType
  activeOnly?: boolean
  lowStockOnly?: boolean
}

export type SupplierDto = {
  id: string
  workspaceId: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  leadTimeDays: number
  notes: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  createdAt: string
  updatedAt: string
}

export type CreateSupplierInput = {
  name: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  leadTimeDays?: number
  notes?: string | null
  address?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type UpdateSupplierInput = Partial<CreateSupplierInput>

export type PromoItemInput = {
  productId: string
  requiredQty: number
}

export type PromoItemDto = {
  id: string
  productId: string
  productName: string
  requiredQty: number
}

export type PromoDto = {
  id: string
  workspaceId: string
  code: string
  name: string
  promoType: PromoType
  discountValue: number
  minPurchaseIdr: number
  startsAt: string
  endsAt: string
  isActive: boolean
  catalogVersion: number
  items: PromoItemDto[]
  createdAt: string
  updatedAt: string
}

export type CreatePromoInput = {
  code: string
  name: string
  promoType: PromoType
  discountValue: number
  minPurchaseIdr?: number
  startsAt: string
  endsAt: string
  isActive?: boolean
  items?: PromoItemInput[]
}

export type UpdatePromoInput = Partial<CreatePromoInput>

export type PurchaseOrderItemInput = {
  productId: string
  qtyOrdered: number
  unitCostIdr: number
}

export type PurchaseOrderItemDto = {
  id: string
  productId: string
  productName: string
  qtyOrdered: number
  unitCostIdr: number
  subtotalIdr: number
}

export type PurchaseOrderDto = {
  id: string
  workspaceId: string
  poNumber: string
  supplierId: string
  supplierName: string
  status: PurchaseOrderStatus
  totalIdr: number
  expectedAt: string | null
  receivedAt: string | null
  notes: string | null
  items: PurchaseOrderItemDto[]
  createdAt: string
  updatedAt: string
}

export type CreatePurchaseOrderInput = {
  poNumber?: string
  supplierId: string
  issueNow?: boolean
  expectedAt?: string | null
  notes?: string | null
  items: PurchaseOrderItemInput[]
}

export type ListCursorQuery = {
  cursor?: string
  limit?: number
  q?: string
}

export type StarterTemplateSeedResultDto = {
  insertedCount: number
  skippedCount: number
}
