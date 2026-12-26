import { formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { buildSupplierOrderMessage, buildWhatsAppUrl } from '@/shared/whatsapp'
import type { ProductItem, PurchaseOrderEntry, SupplierItem } from '../types'

export function buildOrderUrl(
  po: PurchaseOrderEntry,
  suppliers: readonly SupplierItem[],
  products: readonly ProductItem[]
): string | null {
  const phone = suppliers.find((supplier) => supplier.id === po.supplierId)?.phone
  const lines = po.items.map((item) => {
    const unit = products.find((product) => product.id === item.productId)?.unit
    const qty = formatNumberId(item.qtyOrdered)
    return `${item.productName}: ${qty}${unit ? ` ${PRODUCT_UNIT_LABELS[unit]}` : ''}`
  })
  const message = buildSupplierOrderMessage({
    supplierName: po.supplierName,
    poNumber: po.poNumber,
    lines
  })
  return buildWhatsAppUrl(phone, message)
}
