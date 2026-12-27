import type { Metadata } from 'next'
import { PromosView } from '@/features/catalog/components/promos-view'

export const metadata: Metadata = { title: 'Promo' }

export default function PromosPage() {
  return <PromosView />
}
