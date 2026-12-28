'use client'

import { useState } from 'react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { PROPOSAL_DECISION_REASON_LABELS } from '@/shared/enums'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { useProposalsQuery, useRollbackProposalMutation } from '../hooks/use-approvals'
import type { ProposalItem } from '../types'

type OutcomeMeta = {
  key: string
  label: string
  tone: TableStatusTone
}

function resolveOutcome(item: ProposalItem): OutcomeMeta | null {
  if (item.status === 'executed') {
    return item.decidedBy === null
      ? { key: 'auto', label: 'Otomatis', tone: 'info' }
      : { key: 'executed', label: 'Disetujui', tone: 'active' }
  }
  if (item.status === 'rejected') return { key: 'rejected', label: 'Ditolak', tone: 'danger' }
  if (item.status === 'dismissed') return { key: 'dismissed', label: 'Dilewati', tone: 'muted' }
  if (item.status === 'expired') return { key: 'expired', label: 'Kedaluwarsa', tone: 'muted' }
  if (item.status === 'stale_conflict') {
    return { key: 'stale_conflict', label: 'Data sudah berubah', tone: 'warn' }
  }
  return null
}

const DECIDED_FILTERS: readonly OwnerTableFilterDef<ProposalItem>[] = [
  {
    key: 'outcome',
    label: 'Filter Status Keputusan',
    options: [
      { value: 'executed', label: 'Disetujui' },
      { value: 'auto', label: 'Otomatis' },
      { value: 'rejected', label: 'Ditolak' },
      { value: 'dismissed', label: 'Dilewati' },
      { value: 'expired', label: 'Kedaluwarsa' },
      { value: 'stale_conflict', label: 'Data sudah berubah' }
    ],
    matches: (row, selected) => {
      const outcome = resolveOutcome(row)
      return outcome ? selected.includes(outcome.key) : false
    }
  }
]

const DECIDED_SORTS: readonly OwnerTableSortDef<ProposalItem>[] = [
  {
    value: 'decidedAt',
    label: 'Waktu',
    compare: (a, b) => (a.decidedAt ?? a.createdAt).localeCompare(b.decidedAt ?? b.createdAt)
  },
  { value: 'title', label: 'Judul', compare: (a, b) => a.title.localeCompare(b.title) },
  {
    value: 'impact',
    label: 'Perkiraan Dampak',
    compare: (a, b) => a.estimatedImpactIdr - b.estimatedImpactIdr
  }
]

const DECIDED_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'time', label: 'Waktu' },
  { id: 'impact', label: 'Perkiraan Dampak' },
  { id: 'status', label: 'Status' }
]

const matchesDecidedSearch = (row: ProposalItem, q: string) =>
  row.title.toLowerCase().includes(q) ||
  row.rationaleSummary.toLowerCase().includes(q) ||
  (row.decisionNote ?? '').toLowerCase().includes(q)

function DecidedDetailSheet({
  item,
  rollbackPending,
  onRollback,
  onClose
}: {
  item: ProposalItem | null
  rollbackPending: boolean
  onRollback: (proposalId: string) => void
  onClose: () => void
}) {
  const outcome = item ? resolveOutcome(item) : null
  const canRollback =
    item?.status === 'executed' &&
    (item.executedEntityType === 'promo' || item.executedEntityType === 'purchase_order')

  return (
    <Sheet
      open={Boolean(item)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>{item?.title ?? 'Rincian keputusan'}</SheetTitle>
          <SheetDescription>
            {item ? formatDateTimeId(item.decidedAt ?? item.createdAt) : ''}
          </SheetDescription>
        </SheetHeader>
        {item && (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
            {outcome && (
              <div>
                <TableStatusBadge tone={outcome.tone} label={outcome.label} />
              </div>
            )}
            {(item.decisionReason || item.estimatedImpactIdr > 0) && (
              <Panel variant="muted" className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2">
                {item.decisionReason && (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">Alasan</span>
                    <span className="text-sm font-medium text-foreground">
                      {PROPOSAL_DECISION_REASON_LABELS[item.decisionReason]}
                    </span>
                  </div>
                )}
                {item.estimatedImpactIdr > 0 && (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">Perkiraan nilai</span>
                    <span className="type-numeric text-sm font-semibold text-foreground">
                      {formatIdr(item.estimatedImpactIdr)}
                    </span>
                  </div>
                )}
              </Panel>
            )}
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Alasan asisten</p>
              <p className="text-sm leading-relaxed text-foreground">{item.rationaleSummary}</p>
            </div>
            {item.decisionNote && (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-muted-foreground">Catatan keputusan</p>
                <p className="text-sm leading-relaxed text-foreground">{item.decisionNote}</p>
              </div>
            )}
          </div>
        )}
        <SheetFooter>
          {item && canRollback && (
            <Button
              type="button"
              variant="destructive"
              disabled={rollbackPending}
              onClick={() => onRollback(item.id)}
            >
              {rollbackPending ? 'Menarik kembali…' : 'Tarik Kembali'}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

export function isDecidedProposal(item: ProposalItem): boolean {
  return Boolean(resolveOutcome(item))
}

export function DecidedList() {
  const query = useProposalsQuery({ limit: 50 })
  const rollbackMutation = useRollbackProposalMutation()
  const [selected, setSelected] = useState<ProposalItem | null>(null)
  const items = (query.data?.items ?? []).filter(isDecidedProposal)

  return (
    <>
      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="decided-history-search"
        searchPlaceholder="Cari judul keputusan atau alasan…"
        matchesSearch={matchesDecidedSearch}
        filters={DECIDED_FILTERS}
        sortOptions={DECIDED_SORTS}
        defaultSortBy="decidedAt"
        defaultSortDir="desc"
        columns={DECIDED_COLUMNS}
        hasActionsColumn
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada keputusan"
        emptyDescription="Yang kamu setujui, kamu tolak, atau dikerjakan otomatis tercatat di sini."
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Keputusan</TableHead>
            {visibleCols.time && <TableHead>Waktu</TableHead>}
            {visibleCols.impact && <TableHead className="text-right">Perkiraan Dampak</TableHead>}
            {visibleCols.status && <TableHead>Status</TableHead>}
            <TableHead className="w-24 text-right">
              <span className="sr-only">Rincian</span>
            </TableHead>
          </TableRow>
        )}
        renderRow={(item, visibleCols) => {
          const outcome = resolveOutcome(item)
          return (
            <TableRow>
              <TableCell className="max-w-md">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium text-foreground">{item.title}</span>
                  <span className="line-clamp-1 text-xs text-muted-foreground">
                    {item.rationaleSummary}
                  </span>
                </div>
              </TableCell>
              {visibleCols.time && (
                <TableCell className="type-numeric whitespace-nowrap text-muted-foreground">
                  {formatDateTimeId(item.decidedAt ?? item.createdAt)}
                </TableCell>
              )}
              {visibleCols.impact && (
                <TableCell className="type-numeric whitespace-nowrap text-right">
                  {item.estimatedImpactIdr > 0 ? formatIdr(item.estimatedImpactIdr) : '-'}
                </TableCell>
              )}
              {visibleCols.status && outcome && (
                <TableCell>
                  <TableStatusBadge tone={outcome.tone} label={outcome.label} />
                </TableCell>
              )}
              <TableCell className="text-right">
                <Button type="button" variant="outline" onClick={() => setSelected(item)}>
                  Detail
                </Button>
              </TableCell>
            </TableRow>
          )
        }}
      />
      <DecidedDetailSheet
        item={selected}
        rollbackPending={rollbackMutation.isPending}
        onRollback={(proposalId) =>
          rollbackMutation.mutate(proposalId, { onSuccess: () => setSelected(null) })
        }
        onClose={() => setSelected(null)}
      />
    </>
  )
}
