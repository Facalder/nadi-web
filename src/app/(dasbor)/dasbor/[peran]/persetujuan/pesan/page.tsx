import type { Metadata } from 'next'
import { CustomerMessagesView } from '@/features/approvals/components/customer-messages-view'

export const metadata: Metadata = { title: 'Pesan Pelanggan' }

export default function CustomerMessagesPage() {
  return <CustomerMessagesView />
}
