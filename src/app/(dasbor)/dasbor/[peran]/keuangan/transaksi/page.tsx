import type { Metadata } from 'next'
import { TransactionsView } from '@/features/finance/components/transactions-view'

export const metadata: Metadata = { title: 'Transaksi' }

export default function TransactionsPage() {
  return <TransactionsView />
}
