import type { Metadata } from 'next'
import { PurchaseOrdersView } from '@/features/catalog/components/purchase-orders-view'

export const metadata: Metadata = { title: 'Belanja Stok' }

export default function PurchaseOrdersPage() {
  return <PurchaseOrdersView />
}
