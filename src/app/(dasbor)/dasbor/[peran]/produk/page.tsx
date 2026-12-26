import type { Metadata } from 'next'
import { ProductsView } from '@/features/catalog/components/products-view'

export const metadata: Metadata = { title: 'Menu & Stok | Nadi Web' }

export default function ProductsPage() {
  return <ProductsView />
}
