import type {
  PosFulfillmentStatus,
  PosOrderType,
  PosTransactionStatus,
  ProductItemType,
  ProductUnit
} from '@/shared/enums'
import type { MenuOptionSnapshot } from '@/shared/menu-options'

export type KitchenStageStatus = 'queued' | 'preparing' | 'ready' | 'completed'

export type KitchenOrderFilter = 'all' | PosOrderType

export type KitchenOrderLine = {
  id: string
  productId: string
  productNameSnapshot: string
  productCategory: string | null
  options: MenuOptionSnapshot[]
  note: string | null
  qty: number
  isOtherStation?: boolean
}

export type KitchenOrderItem = {
  id: string
  receiptNo: string
  queueNumber: number | null
  customerName: string | null
  orderType: PosOrderType
  tableLabel: string | null
  fulfillmentStatus: PosFulfillmentStatus
  status: PosTransactionStatus
  voidReason: string | null
  voidedAt: string | null
  notes: string | null
  transactedAt: string
  items: KitchenOrderLine[]
}

export type KitchenProductStockItem = {
  id: string
  name: string
  category: string
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  availableQty: number
  minStockThreshold: number
  isActive: boolean
}
