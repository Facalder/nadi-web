import type { ReactNode } from 'react'
import { RoleRouteGuard } from '@/components/layout/role-route-guard'

export default function RoleDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleRouteGuard>{children}</RoleRouteGuard>
}
