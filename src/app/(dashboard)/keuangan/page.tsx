import type { Metadata } from 'next'
import { CashflowView } from '@/features/finance/components/cashflow-view'

export const metadata: Metadata = { title: 'Uang Masuk & Keluar | Nadi Web' }

export default function FinancePage() {
  return <CashflowView />
}
