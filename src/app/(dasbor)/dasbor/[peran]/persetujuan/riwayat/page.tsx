import type { Metadata } from 'next'
import { CheckHistoryView } from '@/features/approvals/components/check-history-view'

export const metadata: Metadata = { title: 'Riwayat Cek | Nadi Web' }

export default function CheckHistoryPage() {
  return <CheckHistoryView />
}
