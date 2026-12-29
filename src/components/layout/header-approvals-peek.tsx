'use client'

import { useState } from 'react'
import { CheckCircleIcon } from '@phosphor-icons/react'
import { NavHoverFrame } from '@/components/layout/nav-hover-shell'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Item } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { useProposalsQuery, type ProposalItem } from '@/features/approvals'
import { AI_ACTION_TYPE_LABELS, formatBadgeCount, formatIdr, formatNumberId } from '@/shared/format'

function ApprovalPreviewList({ items }: { items: readonly ProposalItem[] }) {
  return (
    <ul aria-label="Pratinjau saran menunggu keputusan" className="flex flex-col gap-2">
      {items.map((item) => (
        <Item
          key={item.id}
          variant="outline"
          render={<li />}
          className="flex-nowrap items-start gap-2.5 rounded-lg px-3 py-2"
        >
          <span
            aria-hidden="true"
            className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-accent"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {AI_ACTION_TYPE_LABELS[item.actionType]}
              {item.estimatedImpactIdr !== 0
                ? ` · Dampak ${formatIdr(item.estimatedImpactIdr)}`
                : ''}
            </span>
          </span>
        </Item>
      ))}
    </ul>
  )
}

export function HeaderApprovalsPeek({
  count,
  open = false,
  onToggle
}: {
  count: number
  open?: boolean
  onToggle?: () => void
}) {
  const [hoverOpen, setHoverOpen] = useState(false)
  const proposalsQuery = useProposalsQuery(
    { status: 'pending_approval', limit: 3 },
    hoverOpen && !open
  )
  const items = proposalsQuery.data?.items.slice(0, 3) ?? []
  const label = count > 0 ? `Perlu Keputusan (${formatBadgeCount(count)})` : 'Perlu Keputusan'

  return (
    <HoverCard open={open ? false : hoverOpen} onOpenChange={setHoverOpen}>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            type="button"
            variant={open ? 'secondary' : 'outline'}
            size="icon"
            aria-label={label}
            onClick={() => {
              setHoverOpen(false)
              onToggle?.()
            }}
            className="relative hidden @lg/header:inline-flex"
          />
        }
      >
        <CheckCircleIcon weight="duotone" aria-hidden="true" />
        {count > 0 && (
          <Badge
            variant="accent"
            aria-hidden="true"
            className="type-numeric absolute -top-1 -right-1 h-4.5 min-w-4.5 px-1 text-xs leading-none font-semibold ring-2 ring-background"
          >
            {formatBadgeCount(count)}
          </Badge>
        )}
      </HoverCardTrigger>
      <NavHoverFrame
        title="Perlu Keputusan"
        subtitle={
          count > 0
            ? `${formatNumberId(count)} saran asisten menunggu izinmu`
            : 'Tidak ada saran yang menunggu'
        }
        badge={
          count > 0
            ? { tone: 'warn', label: `${formatNumberId(count)} menunggu` }
            : { tone: 'active', label: 'Selesai' }
        }
        footer="Klik tombol untuk membuka panel persetujuan"
      >
        {proposalsQuery.isPending ? (
          <Skeleton className="h-24 w-full rounded-lg" />
        ) : proposalsQuery.isError ? (
          <DataErrorState
            message="Daftar saran belum bisa dimuat."
            onRetry={() => void proposalsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <DataEmptyState
            title="Semua saran sudah ditinjau"
            description="Usulan baru dari asisten toko akan muncul di sini."
            className="p-4"
          />
        ) : (
          <ApprovalPreviewList items={items} />
        )}
      </NavHoverFrame>
    </HoverCard>
  )
}
