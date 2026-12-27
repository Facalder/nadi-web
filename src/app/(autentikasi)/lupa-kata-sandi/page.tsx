import type { Metadata } from 'next'
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form'
import { NO_INDEX_ROBOTS } from '@/shared/site-metadata'

export const metadata: Metadata = {
  title: 'Lupa Kata Sandi',
  robots: NO_INDEX_ROBOTS
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />
}
