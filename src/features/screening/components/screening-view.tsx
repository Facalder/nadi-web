'use client'

import { PageHeader, PageHeaderButton } from '@/components/layout/page-header'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { useAuthMeQuery } from '@/features/auth'
import { hasPermission } from '@/shared/permissions'
import { useProposeFinding, useScreeningQuery } from '../hooks/use-screening'
import { CustomerScores, SupplierScores } from './screening-scores'
import { StoreFindings } from './store-findings'

export function ScreeningView() {
  const meQuery = useAuthMeQuery(true)
  const canPropose = hasPermission(
    meQuery.data?.activeWorkspace?.effectivePermissions ?? [],
    'ai:approve_draft'
  )
  const query = useScreeningQuery()
  const proposal = useProposeFinding()

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pemeriksaan Toko"
        description="Skor toko, pemasok, dan pelanggan dari data yang tercatat."
        actions={
          <PageHeaderButton
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? 'Memeriksa…' : 'Periksa ulang'}
          </PageHeaderButton>
        }
      />
      {query.isPending && <DataLoadingState rows={5} />}
      {query.isError && <DataErrorState onRetry={() => void query.refetch()} />}
      {query.data && (
        <>
          <StoreFindings
            healthScore={query.data.healthScore}
            findings={query.data.findings}
            canPropose={canPropose}
            proposal={proposal}
          />
          <SupplierScores suppliers={query.data.suppliers} />
          <CustomerScores
            customers={query.data.customers}
            canPropose={canPropose}
            proposal={proposal}
          />
        </>
      )}
    </div>
  )
}
