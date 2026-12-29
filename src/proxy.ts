import { NextResponse, type NextRequest } from 'next/server'
import { resolveSafeNextPath } from '@/shared/auth-schemas'
import { SYSTEM_ROLE_SLUGS } from '@/shared/permissions'
import {
  buildAdminPath,
  buildDashboardEntryHref,
  buildDashboardPath,
  isLegacyDashboardPath,
  LEGACY_ROUTE_REDIRECTS,
  normalizeDashboardSubpath,
  parseDashboardPath,
  resolveDashboardSubpath,
  ROUTES
} from '@/shared/routes'
import {
  isQueryParamsEqual,
  sanitizeAdminSubpathQuery,
  sanitizeAuthPageQuery,
  sanitizeDashboardSubpathQuery
} from '@/shared/url-hygiene'

const SESSION_COOKIE_NAMES = [
  '__Secure-better-auth.session_token',
  'better-auth.session_token'
] as const

const PUBLIC_AUTH_PATHS = new Set<string>([
  ROUTES.LOGIN,
  ROUTES.REGISTER,
  ROUTES.VERIFY_EMAIL,
  ROUTES.FORGOT_PASSWORD,
  ROUTES.RESET_PASSWORD
])

const LEGACY_ROLE_SLUG_MAP: Record<string, string> = SYSTEM_ROLE_SLUGS

function formatUrlWithParams(pathname: string, params: URLSearchParams): string {
  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}

function sanitizeNextParam(raw: string | null): string | null {
  if (!raw) return null
  const safe = resolveSafeNextPath(raw, '')
  return safe || null
}

function sanitizeProtectedUrl(pathname: string, searchParams: URLSearchParams): string {
  if (pathname === ROUTES.DASHBOARD || pathname === '/dashboard') {
    const rawTarget = searchParams.get('tujuan') ?? searchParams.get('next')
    const safeSubpath = resolveDashboardSubpath(rawTarget)
    const clean = new URLSearchParams()
    if (safeSubpath) clean.set('tujuan', safeSubpath)
    return formatUrlWithParams(ROUTES.DASHBOARD, clean)
  }
  const parsed = parseDashboardPath(pathname)
  if (parsed.isAdmin) {
    const cleanParams = sanitizeAdminSubpathQuery(parsed.subpath, searchParams)
    return formatUrlWithParams(buildAdminPath(parsed.subpath), cleanParams)
  }
  if (parsed.roleSlug) {
    const mappedRole = LEGACY_ROLE_SLUG_MAP[parsed.roleSlug] ?? parsed.roleSlug
    const cleanParams = sanitizeDashboardSubpathQuery(parsed.subpath, searchParams)
    return formatUrlWithParams(buildDashboardPath(mappedRole, parsed.subpath), cleanParams)
  }
  if (parsed.subpath) {
    const cleanParams = sanitizeDashboardSubpathQuery(parsed.subpath, searchParams)
    const target = formatUrlWithParams(parsed.subpath, cleanParams)
    return buildDashboardEntryHref(target)
  }
  return pathname
}

function redirectToLogin(request: NextRequest, target: string): NextResponse {
  const loginUrl = new URL(ROUTES.LOGIN, request.url)
  const safeNext = resolveSafeNextPath(target, ROUTES.DASHBOARD)
  loginUrl.searchParams.set('tujuan', safeNext)
  return NextResponse.redirect(loginUrl)
}

export function proxy(request: NextRequest) {
  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) =>
    Boolean(request.cookies.get(name)?.value)
  )
  const { pathname, searchParams } = request.nextUrl
  const legacyDirect = LEGACY_ROUTE_REDIRECTS[pathname]

  if (legacyDirect) {
    const cleanParams = PUBLIC_AUTH_PATHS.has(legacyDirect)
      ? sanitizeAuthPageQuery(legacyDirect, searchParams, sanitizeNextParam)
      : new URLSearchParams()
    return NextResponse.redirect(
      new URL(formatUrlWithParams(legacyDirect, cleanParams), request.url)
    )
  }

  if (PUBLIC_AUTH_PATHS.has(pathname)) {
    const cleanParams = sanitizeAuthPageQuery(pathname, searchParams, sanitizeNextParam)
    if (!isQueryParamsEqual(searchParams, cleanParams)) {
      return NextResponse.redirect(new URL(formatUrlWithParams(pathname, cleanParams), request.url))
    }
    return NextResponse.next()
  }

  if (isLegacyDashboardPath(pathname)) {
    const isLegacyAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
    const legacyAdminSubpath = isLegacyAdmin
      ? normalizeDashboardSubpath(pathname.slice('/admin'.length))
      : ''
    const legacyTarget = isLegacyAdmin
      ? formatUrlWithParams(
          buildAdminPath(legacyAdminSubpath),
          sanitizeAdminSubpathQuery(legacyAdminSubpath, searchParams)
        )
      : buildDashboardEntryHref(
          formatUrlWithParams(
            normalizeDashboardSubpath(pathname),
            sanitizeDashboardSubpathQuery(normalizeDashboardSubpath(pathname), searchParams)
          )
        )
    return hasSessionCookie
      ? NextResponse.redirect(new URL(legacyTarget, request.url))
      : redirectToLogin(request, legacyTarget)
  }

  const canonical = sanitizeProtectedUrl(pathname, searchParams)
  if (!hasSessionCookie) {
    return redirectToLogin(request, canonical)
  }
  const current = formatUrlWithParams(pathname, searchParams)
  if (canonical !== current) {
    return NextResponse.redirect(new URL(canonical, request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/masuk',
    '/daftar',
    '/verifikasi-email',
    '/lupa-kata-sandi',
    '/atur-ulang-kata-sandi',
    '/ganti-kata-sandi/:path*',
    '/persiapan/:path*',
    '/dasbor/:path*',
    '/login',
    '/register',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
    '/change-password/:path*',
    '/onboarding/:path*',
    '/dashboard/:path*',
    '/pos/:path*',
    '/kitchen/:path*',
    '/kasir/:path*',
    '/dapur/:path*',
    '/persetujuan/:path*',
    '/produk/:path*',
    '/keuangan/:path*',
    '/perkiraan/:path*',
    '/pelanggan/:path*',
    '/pengaturan/:path*',
    '/admin/:path*'
  ]
}
