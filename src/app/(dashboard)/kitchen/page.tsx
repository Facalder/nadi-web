import type { Metadata } from 'next'
import { KitchenQueueView } from '@/features/finance/components/kitchen-queue-view'

export const metadata: Metadata = { title: 'Antrean Dapur | Nadi Web' }

export default function KitchenPage() {
  return <KitchenQueueView />
}
