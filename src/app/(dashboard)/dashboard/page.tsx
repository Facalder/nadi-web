import type { Metadata } from 'next'
import { DashboardContainedDemo } from '@/components/layout/dashboard-contained-demo'

export const metadata: Metadata = {
  title: 'Dashboard | Nadi Web'
}

export default function DashboardPage() {
  return <DashboardContainedDemo />
}
