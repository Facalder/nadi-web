import type { Metadata } from 'next'
import { ScreeningView } from '@/features/screening/components/screening-view'

export const metadata: Metadata = { title: 'Pemeriksaan Toko | Nadi Web' }

export default function ScreeningPage() {
  return <ScreeningView />
}
