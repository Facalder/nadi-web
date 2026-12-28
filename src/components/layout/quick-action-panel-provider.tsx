'use client'

import type { ReactNode } from 'react'
import { QuickActionProvider } from '@/components/layout/quick-action-context'
import { QuickActionPanels } from '@/components/layout/quick-action-sheets'

export function QuickActionPanelProvider({
  enabled = true,
  panelsEnabled = enabled,
  children
}: {
  enabled?: boolean
  panelsEnabled?: boolean
  children: ReactNode
}) {
  return (
    <QuickActionProvider enabled={enabled}>
      {children}
      {panelsEnabled && <QuickActionPanels />}
    </QuickActionProvider>
  )
}
