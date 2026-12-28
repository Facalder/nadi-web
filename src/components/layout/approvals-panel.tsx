'use client'

import Link from 'next/link'
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  PushPinIcon,
  PushPinSlashIcon,
  XIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useDecideProposalMutation, useProposalsQuery } from '@/features/approvals'
import { cn } from 'cn'

function ApprovalsPanelHeader({
  isFetching,
  pinned,
  onRefresh,
  onTogglePin,
  onClose
}: {
  isFetching: boolean
  pinned?: boolean
  onRefresh: () => void
  onTogglePin?: () => void
  onClose: () => void
}) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
      <div className="min-w-0">
        <h2 className="truncate font-heading text-sm font-bold text-foreground">Perlu Keputusan</h2>
      </div>
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Muat ulang saran"
                disabled={isFetching}
                onClick={onRefresh}
              />
            }
          >
            {isFetching ? (
              <Spinner aria-hidden="true" />
            ) : (
              <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
            )}
          </TooltipTrigger>
          <TooltipContent>Muat ulang</TooltipContent>
        </Tooltip>
        {onTogglePin && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Toggle
                  pressed={Boolean(pinned)}
                  onPressedChange={() => onTogglePin()}
                  aria-label={pinned ? 'Lepas sematan panel keputusan' : 'Sematkan panel keputusan'}
                  className="size-9 px-0"
                />
              }
            >
              {pinned ? (
                <PushPinSlashIcon weight="duotone" aria-hidden="true" />
              ) : (
                <PushPinIcon weight="duotone" aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>{pinned ? 'Lepas sematan' : 'Sematkan panel'}</TooltipContent>
          </Tooltip>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Tutup panel keputusan"
          onClick={onClose}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

export function ApprovalsPanel({
  pinned,
  onTogglePin,
  onClose
}: {
  pinned?: boolean
  onTogglePin?: () => void
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const { openQuickAction } = useQuickActions()
  const proposalsQuery = useProposalsQuery({ status: 'pending_approval', limit: 4 }, true)
  const decideMutation = useDecideProposalMutation()
  const items = proposalsQuery.data?.items.slice(0, 4) ?? []

  return (
    <div className="@container/approvals flex h-full min-h-0 flex-col bg-background">
      <ApprovalsPanelHeader
        isFetching={proposalsQuery.isFetching}
        pinned={pinned}
        onRefresh={() => void proposalsQuery.refetch()}
        onTogglePin={onTogglePin}
        onClose={onClose}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3 scroll-contain">
        <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">
          Saran terbaru menunggu jawabanmu
        </p>
        {proposalsQuery.isPending ? (
          <DataLoadingState rows={3} />
        ) : proposalsQuery.isError ? (
          <DataErrorState onRetry={() => void proposalsQuery.refetch()} />
        ) : items.length === 0 ? (
          <DataEmptyState
            title="Semua saran sudah ditangani"
            description="Saran baru dari asisten toko akan muncul di sini untuk ditinjau."
            className="py-10"
          />
        ) : (
          <Card className="block gap-0 overflow-hidden rounded-xl p-0">
            <ul className="flex flex-col divide-y divide-border">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="list-item-enter flex flex-col gap-2.5 px-3 py-3 @[22rem]/approvals:flex-row @[22rem]/approvals:items-start @[22rem]/approvals:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {item.rationaleSummary}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={decideMutation.isPending}
                    className="shrink-0 self-start"
                    onClick={() => {
                      if (!pinned) onClose()
                      openQuickAction({ kind: 'approval-review', proposalId: item.id })
                    }}
                  >
                    Tinjau
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <div className="relative z-10 shrink-0 border-t border-border bg-[var(--surface-footer)] p-2">
        <Link
          href={routes.APPROVALS}
          onClick={() => {
            if (!pinned) onClose()
          }}
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'w-full justify-start gap-2 text-muted-foreground hover:text-foreground'
          )}
        >
          <CheckCircleIcon weight="duotone" aria-hidden="true" />
          <span>Lihat selengkapnya</span>
        </Link>
      </div>
    </div>
  )
}

export function ApprovalsSheet({
  open,
  onOpenChange,
  pinned,
  onTogglePin
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pinned?: boolean
  onTogglePin?: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="gap-0 p-0">
        <SheetTitle className="sr-only">Perlu Keputusan</SheetTitle>
        <ApprovalsPanel
          pinned={pinned}
          onTogglePin={onTogglePin}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}
