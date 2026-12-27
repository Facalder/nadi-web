import type { Metadata } from 'next'
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form'
import { NO_INDEX_ROBOTS } from '@/shared/site-metadata'
import { sanitizeTokenParam } from '@/shared/url-hygiene'

export const metadata: Metadata = {
  title: 'Atur Ulang Kata Sandi',
  robots: NO_INDEX_ROBOTS
}

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token
  const rawError = Array.isArray(params.error) ? params.error[0] : params.error

  return (
    <ResetPasswordForm
      token={sanitizeTokenParam(rawToken)}
      invalidTokenError={rawError === 'INVALID_TOKEN'}
    />
  )
}
