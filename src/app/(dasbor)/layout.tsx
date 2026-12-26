import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { DashboardShell } from '@/components/layout/dashboard-shell'
import { AuthGuard } from '@/features/auth/components/auth-guard'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies()
  const sidebarCookie = cookieStore.get('sidebar_state')?.value
  const defaultOpen = sidebarCookie !== 'false'

  return (
    <AuthGuard mode="require-workspace">
      <DashboardShell defaultOpen={defaultOpen}>{children}</DashboardShell>
    </AuthGuard>
  )
}
