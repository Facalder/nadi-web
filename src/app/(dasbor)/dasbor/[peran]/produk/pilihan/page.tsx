import type { Metadata } from 'next'
import { OptionGroupsView } from '@/features/catalog/components/option-groups-view'

export const metadata: Metadata = { title: 'Pilihan Menu | Nadi Web' }

export default function OptionGroupsPage() {
  return <OptionGroupsView />
}
