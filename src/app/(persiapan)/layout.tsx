import type { ReactNode } from 'react'
import { AuthGuard } from '@/features/auth/components/auth-guard'

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return <AuthGuard mode="require-onboarding">{children}</AuthGuard>
}
