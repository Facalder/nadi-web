'use client'

import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { PageHeader } from '@/components/layout/page-header'
import { DataErrorState, DataLoadingState, StaleDataNotice } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { useMonitoringSystemQuery } from '../hooks/use-monitoring'
import { AdminGate } from './admin-gate'
import { SystemHistory } from './system-history'
import { SystemServices } from './system-services'
import { TimeAgo } from './time-ago'

function SystemHealth() {
  const query = useMonitoringSystemQuery()
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Kesehatan Sistem"
        description={
          query.data ? (
            <>
              Status layanan yang dipakai semua toko · dicek{' '}
              <TimeAgo value={query.data.generatedAt} />
            </>
          ) : (
            'Status layanan yang dipakai semua toko.'
          )
        }
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
            <span>{query.isFetching ? 'Memuat…' : 'Muat Ulang'}</span>
          </Button>
        }
      />
      {query.isPending ? (
        <DataLoadingState rows={5} />
      ) : query.data ? (
        <>
          {query.isError && <StaleDataNotice onRetry={() => void query.refetch()} />}
          <SystemServices services={query.data.services} />
          <SystemHistory system={query.data} />
        </>
      ) : (
        <DataErrorState onRetry={() => void query.refetch()} />
      )}
    </div>
  )
}

export function SystemView() {
  return (
    <AdminGate>
      <SystemHealth />
    </AdminGate>
  )
}
