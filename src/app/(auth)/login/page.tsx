import type { Metadata } from 'next'
import { LoginForm } from '@/features/auth/components/login-form'
import { resolveSafeNextPath } from '@/shared/auth-schemas'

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
  const rawVerified = Array.isArray(params.verified) ? params.verified[0] : params.verified
  const rawReset = Array.isArray(params.reset) ? params.reset[0] : params.reset
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next

  return (
    <LoginForm
      initialEmail={rawEmail?.trim()}
      verified={rawVerified === '1'}
      reset={rawReset === '1'}
      nextPath={rawNext ? resolveSafeNextPath(rawNext, '/dashboard') : undefined}
    />
  )
}
