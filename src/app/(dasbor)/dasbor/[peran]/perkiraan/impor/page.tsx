import type { Metadata } from 'next'
import { ImportsView } from '@/features/planning/components/imports-view'

export const metadata: Metadata = { title: 'Impor Data' }

export default function ImportsPage() {
  return <ImportsView />
}
