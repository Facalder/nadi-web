import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DataLoadingState } from '@/components/layout/data-loading-state'
import { OverviewView } from '@/features/overview/components/overview-view'

export const metadata: Metadata = {
  title: 'Hari Ini'
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DataLoadingState rows={4} />}>
      <OverviewView />
    </Suspense>
  )
}
