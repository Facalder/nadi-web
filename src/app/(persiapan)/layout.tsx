import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { AuthGuard } from '@/features/auth/components/auth-guard'
import { NO_INDEX_ROBOTS } from '@/shared/site-metadata'

export const metadata: Metadata = {
  robots: NO_INDEX_ROBOTS
}

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return <AuthGuard mode="require-onboarding">{children}</AuthGuard>
}
