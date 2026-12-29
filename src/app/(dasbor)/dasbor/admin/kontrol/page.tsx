import type { Metadata } from 'next'
import { AdminControlsView } from '@/features/admin/components/admin-controls-view'

export const metadata: Metadata = {
  title: 'Kontrol Platform'
}

export default function AdminControlsPage() {
  return <AdminControlsView />
}
