'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { buildDashboardRoutes } from '@/shared/routes'

const DashboardRouteContext = createContext<string | null>(null)

export function DashboardRouteProvider({
  roleSlug,
  children
}: {
  roleSlug: string | null
  children: ReactNode
}) {
  return (
    <DashboardRouteContext.Provider value={roleSlug}>{children}</DashboardRouteContext.Provider>
  )
}

export function useDashboardRoleSlug(): string | null {
  return useContext(DashboardRouteContext)
}

export function useDashboardRoutes() {
  const roleSlug = useDashboardRoleSlug()
  return useMemo(() => buildDashboardRoutes(roleSlug), [roleSlug])
}
