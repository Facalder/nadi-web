'use client'

import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { canOpenDashboardPage, resolveWorkspaceLanding } from '@/components/layout/dashboard-nav'
import { LoadingGate, useAuthMeQuery } from '@/features/auth'
import {
  buildDashboardPath,
  parseDashboardPath,
  resolveDashboardSubpath,
  resolveWorkspaceRoleSlug,
  ROUTES
} from '@/shared/routes'
import { sanitizeDashboardSubpathQuery } from '@/shared/url-hygiene'

export function DashboardEntryRedirect() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const meQuery = useAuthMeQuery(true)
  const me = meQuery.data
  const nextRaw = searchParams.get('tujuan') ?? searchParams.get('next')
  const safeSubpath = resolveDashboardSubpath(nextRaw)
  const roleSlug = resolveWorkspaceRoleSlug(me?.activeWorkspace)
  const permissions = me?.activeWorkspace?.effectivePermissions ?? []
  const requested = `${ROUTES.DASHBOARD}?${new URLSearchParams({ tujuan: safeSubpath })}`

  const target = !me
    ? null
    : me.user.role === 'super_admin' && !(roleSlug && safeSubpath)
      ? ROUTES.ADMIN
      : roleSlug
        ? resolveWorkspaceLanding(roleSlug, permissions, safeSubpath ? requested : null)
        : ROUTES.ONBOARDING

  useEffect(() => {
    if (target) router.replace(target)
  }, [router, target])

  return <LoadingGate label="Membuka dasbor…" />
}

export function RoleRouteGuard({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const params = useParams<{ peran?: string }>()
  const meQuery = useAuthMeQuery(true)
  const me = meQuery.data
  const expectedRole = resolveWorkspaceRoleSlug(me?.activeWorkspace)
  const paramRole = typeof params.peran === 'string' ? decodeURIComponent(params.peran) : null
  const parsed = parseDashboardPath(pathname)

  const permissions = me?.activeWorkspace?.effectivePermissions ?? []
  const isAllowed = canOpenDashboardPage(parsed.subpath, permissions)

  const redirectBase = !me
    ? null
    : !expectedRole && me.user.role === 'super_admin'
      ? ROUTES.ADMIN
      : expectedRole && paramRole && (paramRole !== expectedRole || !isAllowed)
        ? isAllowed && parsed.subpath
          ? buildDashboardPath(expectedRole, parsed.subpath)
          : resolveWorkspaceLanding(expectedRole, permissions)
        : null

  useEffect(() => {
    if (!redirectBase) return
    if (redirectBase === ROUTES.ADMIN) {
      router.replace(ROUTES.ADMIN)
      return
    }
    const clean = isAllowed
      ? sanitizeDashboardSubpathQuery(parsed.subpath, new URLSearchParams(searchParams.toString()))
      : new URLSearchParams()
    const query = clean.toString()
    router.replace(query ? `${redirectBase}?${query}` : redirectBase)
  }, [isAllowed, parsed.subpath, redirectBase, router, searchParams])

  if (meQuery.isPending || redirectBase) {
    return <LoadingGate variant="content" />
  }
  return children
}
