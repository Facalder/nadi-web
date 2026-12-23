import type { Metadata } from 'next'
import { VerifyEmailForm } from '@/features/auth/components/verify-email-form'

export const metadata: Metadata = {
  title: 'Verifikasi Email | Nadi Web'
}

export default async function VerifyEmailPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawEmail = Array.isArray(params.email) ? params.email[0] : params.email
  const rawOtpSent = Array.isArray(params.otpSent) ? params.otpSent[0] : params.otpSent

  return <VerifyEmailForm initialEmail={rawEmail?.trim()} otpSent={rawOtpSent !== '0'} />
}
