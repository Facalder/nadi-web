'use client'

import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { LoadingGate, useAuthMeQuery } from '@/features/auth'
import {
  buildDashboardPath,
  parseDashboardPath,
  resolveDashboardSubpath,
  resolveDefaultDashboardSubpath,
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
  const defaultSubpath = resolveDefaultDashboardSubpath(
    me?.activeWorkspace?.effectivePermissions ?? []
  )

  const target = !me
    ? null
    : roleSlug && safeSubpath
      ? buildDashboardPath(roleSlug, safeSubpath)
      : me.user.role === 'super_admin'
        ? ROUTES.ADMIN
        : roleSlug
          ? buildDashboardPath(roleSlug, defaultSubpath)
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

  const redirectBase = !me
    ? null
    : !expectedRole && me.user.role === 'super_admin'
      ? ROUTES.ADMIN
      : expectedRole && paramRole && paramRole !== expectedRole
        ? buildDashboardPath(expectedRole, parsed.subpath)
        : null

  useEffect(() => {
    if (!redirectBase) return
    if (redirectBase === ROUTES.ADMIN) {
      router.replace(ROUTES.ADMIN)
      return
    }
    const clean = sanitizeDashboardSubpathQuery(
      parsed.subpath,
      new URLSearchParams(searchParams.toString())
    )
    const query = clean.toString()
    router.replace(query ? `${redirectBase}?${query}` : redirectBase)
  }, [parsed.subpath, redirectBase, router, searchParams])

  if (meQuery.isPending || redirectBase) {
    return <LoadingGate label="Membuka dasbor sesuai jabatan…" />
  }
  return children
}
