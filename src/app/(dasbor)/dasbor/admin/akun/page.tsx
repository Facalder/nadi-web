import type { Metadata } from 'next'
import { AdminAccountView } from '@/features/admin/components/admin-account-view'

export const metadata: Metadata = {
  title: 'Akun Admin'
}

export default function AdminAccountPage() {
  return <AdminAccountView />
}
