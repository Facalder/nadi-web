import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DataLoadingState } from '@/components/layout/state-views'
import { SettingsShellView } from '@/features/settings/components/settings-shell-view'

export const metadata: Metadata = { title: 'Pengaturan | Nadi Web' }

export default function SettingsPage() {
  return (
    <Suspense fallback={<DataLoadingState rows={4} />}>
      <SettingsShellView />
    </Suspense>
  )
}
