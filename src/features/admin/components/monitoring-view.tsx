'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ServerBatchControls } from '@/components/layout/owner-table-cells'
import { PageHeader } from '@/components/layout/page-header'
import {
  DataEmptyState,
  DataErrorState,
  DataLoadingState,
  StaleDataNotice
} from '@/components/layout/state-views'
import { useCursorStack, useUrlParamState } from '@/hooks/use-table-state'
import { INCIDENT_VIEW_EMPTY } from '@/shared/monitoring-format'
import { INCIDENT_VIEW_FILTERS } from '@/shared/monitoring-schemas'
import { cn } from 'cn'
import { useIncidentsQuery } from '../hooks/use-monitoring'
import { AdminGate } from './admin-gate'
import { AdminWorkspaceDetailSheet } from './admin-workspace-detail-sheet'
import { IncidentDetailSheet } from './incident-detail-sheet'
import { IncidentList } from './incident-list'
import { MonitoringFilters, SCOPE_FILTERS, SEVERITY_FILTERS } from './monitoring-filters'
import { MonitoringRules } from './monitoring-rules'
import { RunCheckButton } from './run-check-button'

const PAGE_SIZE = 30

function useSelectedIncident() {
  const router = useRouter()
  const pathname = usePathname()
  const linkedId = useSearchParams().get('masalah')
  const [selectedId, setSelectedId] = useState(linkedId)
  const [knownLinkedId, setKnownLinkedId] = useState(linkedId)
  if (linkedId !== knownLinkedId) {
    setKnownLinkedId(linkedId)
    setSelectedId(linkedId)
  }

  function close() {
    setSelectedId(null)
    if (!linkedId) return
    const params = new URLSearchParams(window.location.search)
    params.delete('masalah')
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  return { selectedId, select: setSelectedId, close }
}

function MonitoringBoard() {
  const cursor = useCursorStack()
  const [view, setView] = useUrlParamState('tampilan', 'active', INCIDENT_VIEW_FILTERS)
  const [scope, setScope] = useUrlParamState('sumber', 'all', SCOPE_FILTERS)
  const [severity, setSeverity] = useUrlParamState('tingkat', 'all', SEVERITY_FILTERS)
  const selection = useSelectedIncident()
  const [storeId, setStoreId] = useState<string | null>(null)
  const query = useIncidentsQuery({
    view,
    scope: scope === 'all' ? undefined : scope,
    severity: severity === 'all' ? undefined : severity,
    cursor: cursor.currentCursor,
    limit: PAGE_SIZE
  })
  const items = query.data?.items ?? []
  const selected = items.find((item) => item.id === selection.selectedId) ?? null
  const isFiltered = scope !== 'all' || severity !== 'all'

  const withReset =
    <T,>(apply: (next: T) => void) =>
    (next: T) => {
      apply(next)
      cursor.reset()
    }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Pemantauan"
        description="AI memeriksa toko dan layanan secara otomatis, lalu memberi tahu saat ada masalah."
        actions={<RunCheckButton />}
      />
      <section aria-label="Daftar masalah" className="flex flex-col gap-4">
        <MonitoringFilters
          view={view}
          scope={scope}
          severity={severity}
          onView={withReset(setView)}
          onScope={withReset(setScope)}
          onSeverity={withReset(setSeverity)}
        />
        {query.isPending ? (
          <DataLoadingState rows={5} />
        ) : !query.data ? (
          <DataErrorState onRetry={() => void query.refetch()} />
        ) : (
          <div
            aria-busy={query.isPlaceholderData}
            className={cn(
              'flex flex-col gap-4 transition-opacity duration-150',
              query.isPlaceholderData && 'opacity-60'
            )}
          >
            {query.isError && <StaleDataNotice onRetry={() => void query.refetch()} />}
            {items.length > 0 ? (
              <IncidentList
                incidents={items}
                label="Daftar masalah"
                onSelect={(incidentId) => selection.select(incidentId)}
              />
            ) : isFiltered ? (
              <DataEmptyState
                title="Tidak ada masalah yang cocok"
                description="Ubah sumber atau tingkat untuk melihat masalah lain."
              />
            ) : (
              <DataEmptyState {...INCIDENT_VIEW_EMPTY[view]} />
            )}
            <ServerBatchControls
              loadedCount={items.length}
              serverPagination={{
                hasPrevious: cursor.hasPrevious,
                hasMore: query.data.hasMore,
                isLoading: query.isFetching,
                onPrevious: cursor.goPrevious,
                onNext: () => cursor.goNext(query.data.nextCursor)
              }}
            />
          </div>
        )}
      </section>
      <MonitoringRules />
      <IncidentDetailSheet
        incident={selected}
        onClose={selection.close}
        onOpenStore={(workspaceId) => {
          selection.close()
          setStoreId(workspaceId)
        }}
      />
      <AdminWorkspaceDetailSheet workspaceId={storeId} onClose={() => setStoreId(null)} />
    </div>
  )
}

export function MonitoringView() {
  return (
    <AdminGate>
      <MonitoringBoard />
    </AdminGate>
  )
}
