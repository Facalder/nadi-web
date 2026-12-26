import type { Metadata } from 'next'
import { OverviewView } from '@/features/overview/components/overview-view'

export const metadata: Metadata = {
  title: 'Hari Ini | Nadi Web'
}

export default function DashboardPage() {
  return <OverviewView />
}
