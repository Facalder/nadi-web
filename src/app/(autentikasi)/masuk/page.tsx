import type { Metadata } from 'next'
import { LoginForm } from '@/features/auth/components/login-form'
import { resolveSafeNextPath } from '@/shared/auth-schemas'
import { ROUTES } from '@/shared/routes'
import { sanitizeEmailParam } from '@/shared/url-hygiene'

export const metadata: Metadata = {
  title: 'Masuk | Nadi Web'
}

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawEmail = Array.isArray(params.email) ? params.email[0] : params.email
  const rawVerified = Array.isArray(params.terverifikasi)
    ? params.terverifikasi[0]
    : (params.terverifikasi ??
      (Array.isArray(params.verified) ? params.verified[0] : params.verified))
  const rawReset = Array.isArray(params['diatur-ulang'])
    ? params['diatur-ulang'][0]
    : (params['diatur-ulang'] ?? (Array.isArray(params.reset) ? params.reset[0] : params.reset))
  const rawNext = Array.isArray(params.tujuan)
    ? params.tujuan[0]
    : (params.tujuan ?? (Array.isArray(params.next) ? params.next[0] : params.next))

  return (
    <LoginForm
      initialEmail={sanitizeEmailParam(rawEmail)}
      verified={rawVerified === '1'}
      reset={rawReset === '1'}
      nextPath={rawNext ? resolveSafeNextPath(rawNext, ROUTES.DASHBOARD) : undefined}
    />
  )
}
