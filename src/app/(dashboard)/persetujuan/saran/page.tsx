import type { Metadata } from 'next'
import { SuggestionsView } from '@/features/approvals/components/suggestions-view'

export const metadata: Metadata = { title: 'Saran Ringan | Nadi Web' }

export default function SuggestionsPage() {
  return <SuggestionsView />
}
