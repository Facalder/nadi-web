'use client'

import { PageHeader } from '@/components/layout/page-header'
import { AccessDeniedState, DataLoadingState } from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { AdminWorkspacesTable } from './admin-workspaces-table'

export function AdminWorkspacesView() {
  const meQuery = useAuthMeQuery(true)
  const isSuperAdmin = meQuery.data?.user.role === 'super_admin'

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!isSuperAdmin) {
    return (
      <AccessDeniedState description="Halaman Daftar Toko hanya tersedia untuk akun pengelola super admin." />
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Daftar Toko"
        description="Saring seluruh toko berdasarkan status, jenis usaha, atau penanda kendala operasional."
      />
      <AdminWorkspacesTable enabled={isSuperAdmin} />
    </div>
  )
}
