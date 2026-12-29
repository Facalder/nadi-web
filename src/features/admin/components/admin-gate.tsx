'use client'

import type { ReactNode } from 'react'
import { AccessDeniedState, DataLoadingState } from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'

export function AdminGate({ children }: { children: ReactNode }) {
  const meQuery = useAuthMeQuery(true)
  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (meQuery.data?.user.role !== 'super_admin') {
    return <AccessDeniedState description="Halaman ini hanya untuk admin platform." />
  }
  return children
}
