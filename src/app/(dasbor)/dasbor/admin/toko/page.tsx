import type { Metadata } from 'next'
import { AdminWorkspacesView } from '@/features/admin/components/admin-workspaces-view'

export const metadata: Metadata = {
  title: 'Daftar Toko'
}

export default function AdminWorkspacesPage() {
  return <AdminWorkspacesView />
}
