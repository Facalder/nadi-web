import type { Metadata } from 'next'
import { AdminBroadcastsView } from '@/features/admin/components/admin-broadcasts-view'

export const metadata: Metadata = {
  title: 'Email Pemilik'
}

export default function AdminBroadcastsPage() {
  return <AdminBroadcastsView />
}
