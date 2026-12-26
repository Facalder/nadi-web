import type { Metadata } from 'next'
import { TransactionsView } from '@/features/finance/components/transactions-view'

export const metadata: Metadata = { title: 'Transaksi | Nadi Web' }

export default function TransactionsPage() {
  return <TransactionsView />
}
