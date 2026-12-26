import type { Metadata } from 'next'
import { PromosView } from '@/features/catalog/components/promos-view'

export const metadata: Metadata = { title: 'Promo | Nadi Web' }

export default function PromosPage() {
  return <PromosView />
}
