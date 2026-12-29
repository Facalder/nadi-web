'use client'

import { useState } from 'react'
import { PageHeader } from '@/components/layout/page-header'
import {
  AccessDeniedState,
  DataErrorState,
  DataLoadingState
} from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { useBroadcastOverviewQuery } from '../hooks/use-broadcasts'
import type { BroadcastContentInput } from '../types'
import { AdminBroadcastComposer } from './admin-broadcast-composer'
import { AdminBroadcastHistory } from './admin-broadcast-history'

type ReuseBroadcastDraft = {
  key: number
  content: BroadcastContentInput
}

export function AdminBroadcastsView() {
  const meQuery = useAuthMeQuery(true)
  const isSuperAdmin = meQuery.data?.user.role === 'super_admin'
  const overviewQuery = useBroadcastOverviewQuery(isSuperAdmin)
  const [reuseDraft, setReuseDraft] = useState<ReuseBroadcastDraft | null>(null)

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!isSuperAdmin) {
    return (
      <AccessDeniedState description="Halaman Email Pemilik hanya tersedia untuk akun pengelola super admin." />
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Email Pemilik"
        description="Kirim kabar pemeliharaan, info penting, atau fitur baru ke pemilik toko terverifikasi."
      />
      {overviewQuery.isPending ? (
        <DataLoadingState rows={5} />
      ) : overviewQuery.data ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl/main:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <AdminBroadcastComposer
            key={reuseDraft?.key ?? 0}
            audience={overviewQuery.data.audience}
            initialContent={reuseDraft?.content}
          />
          <AdminBroadcastHistory
            items={overviewQuery.data.items}
            onReuse={(item) =>
              setReuseDraft({
                key: Date.now(),
                content: { kind: item.kind, subject: item.subject, message: item.message }
              })
            }
          />
        </div>
      ) : (
        <DataErrorState onRetry={() => void overviewQuery.refetch()} />
      )}
    </div>
  )
}
