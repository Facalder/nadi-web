import type { Metadata } from 'next'
import { MonitoringView } from '@/features/admin/components/monitoring-view'

export const metadata: Metadata = {
  title: 'Pemantauan'
}

export default function AdminMonitoringPage() {
  return <MonitoringView />
}
