import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DashboardEntryRedirect } from '@/components/layout/role-route-guard'
import { LoadingGate } from '@/features/auth'

export const metadata: Metadata = {
  title: 'Dashboard | Nadi Web'
}

export default function DashboardIndexPage() {
  return (
    <Suspense fallback={<LoadingGate label="Membuka dashboard…" />}>
      <DashboardEntryRedirect />
    </Suspense>
  )
}
