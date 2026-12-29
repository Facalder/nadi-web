import type { Metadata } from 'next'
import { SystemView } from '@/features/admin/components/system-view'

export const metadata: Metadata = {
  title: 'Kesehatan Sistem'
}

export default function AdminSystemPage() {
  return <SystemView />
}
