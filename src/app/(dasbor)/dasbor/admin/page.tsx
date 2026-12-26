import type { Metadata } from 'next'
import { AdminView } from '@/features/admin/components/admin-view'

export const metadata: Metadata = {
  title: 'Panel Platform | Nadi Web'
}

export default function AdminPage() {
  return <AdminView />
}
