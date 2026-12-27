import type { Metadata } from 'next'
import { AuthGuard } from '@/features/auth/components/auth-guard'
import { ChangePasswordForm } from '@/features/auth/components/change-password-form'
import { NO_INDEX_ROBOTS } from '@/shared/site-metadata'

export const metadata: Metadata = {
  title: 'Ganti Kata Sandi Sementara',
  robots: NO_INDEX_ROBOTS
}

export default function ChangePasswordPage() {
  return (
    <AuthGuard mode="require-password-change">
      <ChangePasswordForm />
    </AuthGuard>
  )
}
