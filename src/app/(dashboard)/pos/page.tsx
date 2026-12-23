import type { Metadata } from 'next'
import { DashboardFullDemo } from '@/components/layout/dashboard-full-demo'

export const metadata: Metadata = {
  title: 'Kasir & Workspace | Nadi Web'
}

export default function PosWorkspacePage() {
  return <DashboardFullDemo />
}
