import type { Metadata } from 'next'
import { ApprovalsView } from '@/features/approvals/components/approvals-view'

export const metadata: Metadata = { title: 'Perlu Keputusan | Nadi Web' }

export default function ApprovalsPage() {
  return <ApprovalsView />
}
