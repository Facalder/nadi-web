import type { Metadata } from 'next'
import { PosView } from '@/features/pos/components/pos-view'

export const metadata: Metadata = {
  title: 'Kasir | Nadi Web'
}

export default function PosWorkspacePage() {
  return <PosView />
}
