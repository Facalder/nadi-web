import type { Metadata } from 'next'
import { PurchaseOrdersView } from '@/features/catalog/components/purchase-orders-view'

export const metadata: Metadata = { title: 'Pesanan Stok (PO) | Nadi Web' }

export default function PurchaseOrdersPage() {
  return <PurchaseOrdersView />
}
