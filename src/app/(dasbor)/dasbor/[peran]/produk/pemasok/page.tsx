import type { Metadata } from 'next'
import { SuppliersView } from '@/features/catalog/components/suppliers-view'

export const metadata: Metadata = { title: 'Pemasok | Nadi Web' }

export default function SuppliersPage() {
  return <SuppliersView />
}
