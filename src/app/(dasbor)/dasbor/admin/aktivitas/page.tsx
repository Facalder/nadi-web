import type { Metadata } from 'next'
import { AuditView } from '@/features/admin/components/audit-view'

export const metadata: Metadata = {
  title: 'Catatan Aktivitas'
}

export default function AdminAuditPage() {
  return <AuditView />
}
