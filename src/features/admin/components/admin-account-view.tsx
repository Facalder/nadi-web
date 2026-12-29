'use client'

import { PageHeader } from '@/components/layout/page-header'
import {
  AccountProfileSection,
  AccountSecuritySection,
  AccountSessionsSection
} from '@/features/settings'
import { AdminGate } from './admin-gate'

export function AdminAccountView() {
  return (
    <AdminGate>
      <div className="flex min-w-0 flex-col gap-8">
        <PageHeader
          title="Akun Admin"
          description="Nama, kata sandi, dan perangkat yang sedang masuk ke akun ini."
        />
        <div className="@container/settings flex max-w-4xl min-w-0 flex-col gap-8">
          <AccountProfileSection />
          <AccountSecuritySection />
          <AccountSessionsSection />
        </div>
      </div>
    </AdminGate>
  )
}
