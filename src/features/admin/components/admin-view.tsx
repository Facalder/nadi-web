'use client'

import { useState } from 'react'
import { PageHeader } from '@/components/layout/page-header'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { formatDateId } from '@/shared/format'
import { useMonitoringOverviewQuery } from '../hooks/use-monitoring'
import type { IncidentDto } from '../types'
import { AdminAttentionPanel } from './admin-attention-panel'
import { AdminGate } from './admin-gate'
import { AdminTodayBand } from './admin-today-band'
import { AdminTrendsSection } from './admin-trends-section'
import { AdminWorkspaceDetailSheet } from './admin-workspace-detail-sheet'
import { IncidentDetailSheet } from './incident-detail-sheet'
import { RunCheckButton } from './run-check-button'

function AdminOverview() {
  const [todayDate] = useState(() => new Date())
  const [selectedIncident, setSelectedIncident] = useState<IncidentDto | null>(null)
  const [storeId, setStoreId] = useState<string | null>(null)
  const query = useMonitoringOverviewQuery()
  const activeIncident =
    selectedIncident && query.data
      ? (query.data.incidents.find((item) => item.id === selectedIncident.id) ?? selectedIncident)
      : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Panel Platform"
        description={`${formatDateId(todayDate)} · Ringkasan kondisi toko dan layanan Nadi`}
        actions={<RunCheckButton />}
      />
      {query.isPending ? (
        <DataLoadingState rows={4} />
      ) : query.data ? (
        <>
          <AdminTodayBand today={query.data.today} />
          <AdminAttentionPanel overview={query.data} onSelectIncident={setSelectedIncident} />
        </>
      ) : (
        <DataErrorState onRetry={() => void query.refetch()} />
      )}
      <AdminTrendsSection />
      <IncidentDetailSheet
        incident={activeIncident}
        onClose={() => setSelectedIncident(null)}
        onOpenStore={(workspaceId) => {
          setSelectedIncident(null)
          setStoreId(workspaceId)
        }}
      />
      <AdminWorkspaceDetailSheet workspaceId={storeId} onClose={() => setStoreId(null)} />
    </div>
  )
}

export function AdminView() {
  return (
    <AdminGate>
      <AdminOverview />
    </AdminGate>
  )
}
