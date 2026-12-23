import type { Metadata } from 'next'
import { AuthGuard } from '@/features/auth/components/auth-guard'
import { ChangePasswordForm } from '@/features/auth/components/change-password-form'

export const metadata: Metadata = {
  title: 'Ganti Kata Sandi Sementara | Nadi Web'
}

export default function ChangePasswordPage() {
  return (
    <AuthGuard mode="require-password-change">
      <ChangePasswordForm />
    </AuthGuard>
  )
}
