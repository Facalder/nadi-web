import { NextResponse, type NextRequest } from 'next/server'
import { resolveSafeNextPath } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'

const SESSION_COOKIE_NAMES = [
  '__Secure-better-auth.session_token',
  'better-auth.session_token'
] as const

export function proxy(request: NextRequest) {
  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) =>
    Boolean(request.cookies.get(name)?.value)
  )
  if (hasSessionCookie) {
    return NextResponse.next()
  }
  const requested = `${request.nextUrl.pathname}${request.nextUrl.search}`
  const safeNext = resolveSafeNextPath(requested, ROUTES.DASHBOARD)
  const loginUrl = new URL(ROUTES.LOGIN, request.url)
  loginUrl.searchParams.set('next', safeNext)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: [
    '/onboarding/:path*',
    '/dashboard/:path*',
    '/pos/:path*',
    '/kitchen/:path*',
    '/persetujuan/:path*',
    '/produk/:path*',
    '/keuangan/:path*',
    '/perkiraan/:path*',
    '/pelanggan/:path*',
    '/pengaturan/:path*',
    '/admin/:path*',
    '/change-password/:path*'
  ]
}
