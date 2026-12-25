import type { ProductItemType, ProductUnit, PromoType, PurchaseOrderStatus } from '@/shared/enums'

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
  costPriceIdr: number
  stockQty: number
  minStockThreshold: number
  isActive: boolean
  updatedAt: string
}

export type SupplierItem = {
  id: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  leadTimeDays: number
  notes: string | null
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
  isActive: boolean
}

export type SupplierSavePayload = {
  name: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  leadTimeDays: number
  notes?: string | null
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
