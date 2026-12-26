'use client'

import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { useProposalsQuery } from '../hooks/use-approvals'
import type { ProposalItem } from '../types'

const OUTCOME_LABELS: Partial<Record<ProposalItem['status'], string>> = {
  executed: 'Disetujui',
  rejected: 'Ditolak',
  dismissed: 'Dilewati',
  expired: 'Kedaluwarsa',
  stale_conflict: 'Data sudah berubah'
}

const outcomeLabel = (item: ProposalItem) =>
  item.status === 'executed' && item.decidedBy === null ? 'Otomatis' : OUTCOME_LABELS[item.status]

export function DecidedList() {
  const query = useProposalsQuery({ limit: 30 })
  if (query.isPending) return <DataLoadingState rows={3} />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />
  const items = (query.data?.items ?? []).filter((item) => outcomeLabel(item))
  if (items.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada keputusan"
        description="Yang kamu setujui, kamu tolak, atau dikerjakan otomatis tercatat di sini."
      />
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => (
        <Card key={item.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium break-words text-foreground">{item.title}</p>
              <p className="type-numeric text-xs text-muted-foreground">
                {formatDateTimeId(item.decidedAt ?? item.createdAt)}
                {item.estimatedImpactIdr > 0 ? ` · ${formatIdr(item.estimatedImpactIdr)}` : ''}
              </p>
            </div>
            <Badge variant={item.status === 'executed' ? 'secondary' : 'outline'}>
              {outcomeLabel(item)}
            </Badge>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
