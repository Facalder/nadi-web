import type { Metadata } from 'next'
import { CustomersView } from '@/features/customers/components/customers-view'

export const metadata: Metadata = { title: 'Pelanggan | Nadi Web' }

export default function CustomersPage() {
  return <CustomersView />
}
