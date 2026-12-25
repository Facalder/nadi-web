import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import type { useProposalsQuery } from '../hooks/use-approvals'
import { ProposalCard } from './proposal-card'

export function ProposalListPanel({
  query,
  emptyTitle,
  emptyDescription,
  cardProps
}: {
  query: ReturnType<typeof useProposalsQuery>
  emptyTitle: string
  emptyDescription: string
  cardProps: Omit<Parameters<typeof ProposalCard>[0], 'item'>
}) {
  if (query.isPending) return <DataLoadingState />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />
  const items = query.data?.items ?? []
  if (items.length === 0) {
    return <DataEmptyState title={emptyTitle} description={emptyDescription} />
  }
  return items.map((item) => <ProposalCard key={item.id} item={item} {...cardProps} />)
}
