import type {
  CustomerSegment,
  PosFulfillmentStatus,
  PosOrderType,
  PosPaymentMethod,
  PosShiftStatus,
  PosTransactionStatus,
  ProductItemType,
  ProductUnit,
  PromoType
} from '@/shared/enums'
import type { MenuOptionSnapshot } from '@/shared/menu-options'

export type PosProductItem = {
  id: string
  sku: string | null
  name: string
  category: string
  imageUrl: string | null
  itemType: ProductItemType
  unit: ProductUnit
  requiresKitchen: boolean
  sellPriceIdr: number
  availableQty: number
  minStockThreshold: number
  isActive: boolean
  optionGroupIds: string[]
}

export type PosMenuOption = {
  id: string
  name: string
  priceDeltaIdr: number
  isActive: boolean
  availableQty: number | null
}

export type PosOptionGroup = {
  id: string
  name: string
  minSelect: number
  maxSelect: number
  options: PosMenuOption[]
}

export type PosPromoItem = {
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

export type PosCustomerItem = {
  id: string
  maskCode: string
  fullName: string
  phone: string | null
  segmentTag: CustomerSegment
  totalOrdersCount: number
  totalSpentIdr: number
  lastTransactionAt: string | null
}

export type PosShiftItem = {
  id: string
  status: PosShiftStatus
  openingCashIdr: number
  expectedCashIdr: number | null
  actualCashIdr: number | null
  varianceIdr: number | null
  notes: string | null
  openedAt: string
  closedAt: string | null
}

export type PosCheckoutPayload = {
  shiftId?: string | null
  customerId?: string | null
  customerName?: string | null
  promoId?: string | null
  orderType: PosOrderType
  tableLabel: string | null
  paymentMethod: PosPaymentMethod
  paymentReference?: string | null
  amountPaidIdr: number
  idempotencyKey: string
  notes?: string | null
  items: Array<{ productId: string; qty: number; optionIds: string[]; note: string | null }>
}

export type PosTransactionResult = {
  id: string
  receiptNo: string
  queueNumber: number | null
  customerName: string | null
  orderType: PosOrderType
  tableLabel: string | null
  fulfillmentStatus: PosFulfillmentStatus
  paymentMethod: PosPaymentMethod
  paymentReference: string | null
  subtotalIdr: number
  discountIdr: number
  serviceIdr: number
  taxIdr: number
  totalIdr: number
  amountPaidIdr: number
  changeIdr: number
  status: PosTransactionStatus
  voidReason: string | null
  voidedAt: string | null
  notes: string | null
  transactedAt: string
  items: Array<{
    id: string
    productId: string
    productNameSnapshot: string
    productCategory: string | null
    options: MenuOptionSnapshot[]
    note: string | null
    qty: number
    unitPriceIdr: number
    discountIdr: number
    lineTotalIdr: number
  }>
}

export type PosLineSelection = {
  options: PosMenuOption[]
  note: string | null
}

export type PosCartLine = PosLineSelection & {
  key: string
  product: PosProductItem
  qty: number
  unitPriceIdr: number
}
