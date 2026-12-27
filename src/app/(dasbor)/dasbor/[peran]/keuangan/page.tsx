import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DataLoadingState } from '@/components/layout/data-loading-state'
import { CashflowView } from '@/features/finance/components/cashflow-view'

export const metadata: Metadata = { title: 'Uang Masuk & Keluar' }

export default function FinancePage() {
  return (
    <Suspense fallback={<DataLoadingState rows={6} />}>
      <CashflowView />
    </Suspense>
  )
}
