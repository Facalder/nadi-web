import type { Metadata } from 'next'
import { ProductsView } from '@/features/catalog/components/products-view'

export const metadata: Metadata = { title: 'Bahan Baku' }

export default function RawMaterialsPage() {
  return <ProductsView defaultTab="bahan" />
}
