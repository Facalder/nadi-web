import type { Metadata } from 'next'
import { CategoriesView } from '@/features/catalog/components/categories-view'

export const metadata: Metadata = { title: 'Kategori' }

export default function CategoriesPage() {
  return <CategoriesView />
}
