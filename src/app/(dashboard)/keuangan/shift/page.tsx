import type { Metadata } from 'next'
import { ShiftsView } from '@/features/finance/components/shifts-view'

export const metadata: Metadata = { title: 'Riwayat Shift | Nadi Web' }

export default function ShiftsPage() {
  return <ShiftsView />
}
