import type { Metadata } from 'next'
import { KitchenQueueView } from '@/features/kitchen/components/kitchen-queue-view'

export const metadata: Metadata = { title: 'Antrean Dapur' }

export default function KitchenPage() {
  return <KitchenQueueView />
}
