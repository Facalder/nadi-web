import type { Metadata } from 'next'
import { VerifyEmailForm } from '@/features/auth/components/verify-email-form'
import { NO_INDEX_ROBOTS } from '@/shared/site-metadata'
import { sanitizeEmailParam } from '@/shared/url-hygiene'

export const metadata: Metadata = {
  title: 'Verifikasi Email',
  robots: NO_INDEX_ROBOTS
}

export default async function VerifyEmailPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawEmail = Array.isArray(params.email) ? params.email[0] : params.email
  const rawOtp = Array.isArray(params.otp)
    ? params.otp[0]
    : (params.otp ?? (Array.isArray(params.otpSent) ? params.otpSent[0] : params.otpSent))

  return <VerifyEmailForm initialEmail={sanitizeEmailParam(rawEmail)} otpSent={rawOtp !== '0'} />
}
