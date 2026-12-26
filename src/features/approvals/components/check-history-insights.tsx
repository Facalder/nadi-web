'use client'

import { useMemo, useState } from 'react'
import { CheckIcon, InfoIcon, WarningCircleIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatDateTimeId } from '@/shared/format'
import { cn } from 'cn'
import type { InsightItem } from '../types'

type InsightFilter = 'all' | 'unread' | 'important'

function SeverityIcon({ severity }: { severity: InsightItem['severity'] }) {
  if (severity === 'critical') {
    return (
      <WarningOctagonIcon
        weight="duotone"
        className="mt-0.5 size-5 shrink-0 text-destructive"
        aria-hidden="true"
      />
    )
  }
  if (severity === 'warning') {
    return (
      <WarningCircleIcon
        weight="duotone"
        className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400"
        aria-hidden="true"
      />
    )
  }
  return (
    <InfoIcon weight="duotone" className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
  )
}

function isStockRelated(item: InsightItem): boolean {
  const haystack = `${item.title} ${item.summaryText}`.toLowerCase()
  return haystack.includes('stok') || haystack.includes('belanja stok')
}

function InsightRow({
  item,
  canManageStock,
  canCreateOrder,
  ackPending,
  onAcknowledge
}: {
  item: InsightItem
  canManageStock: boolean
  canCreateOrder: boolean
  ackPending: boolean
  onAcknowledge: (id: string) => void
}) {
  const { openQuickAction } = useQuickActions()
  const isUnread = !item.acknowledgedAt
  const showStockShortcuts = isStockRelated(item) && (canManageStock || canCreateOrder)

  return (
    <li
      className={cn(
        'flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-5',
        isUnread && 'bg-primary/[0.03] dark:bg-primary/[0.06]'
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <SeverityIcon severity={item.severity} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p
              className={cn('text-sm text-foreground', isUnread ? 'font-semibold' : 'font-medium')}
            >
              {item.title}
            </p>
            {isUnread && <Badge variant="default">Belum dibaca</Badge>}
            <span className="type-numeric text-xs text-muted-foreground">
              {formatDateTimeId(item.createdAt)}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.summaryText}</p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
        {showStockShortcuts && canManageStock && (
          <Button
            type="button"
            variant="outline"
            onClick={() => openQuickAction({ kind: 'stock-adjust' })}
          >
            Ubah Stok
          </Button>
        )}
        {showStockShortcuts && canCreateOrder && (
          <Button
            type="button"
            variant="outline"
            onClick={() => openQuickAction({ kind: 'purchase-order' })}
          >
            Belanja Stok
          </Button>
        )}
        {isUnread ? (
          <Button
            type="button"
            variant="outline"
            disabled={ackPending}
            onClick={() => onAcknowledge(item.id)}
          >
            Tandai dibaca
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 text-xs text-muted-foreground">
            <CheckIcon className="size-3.5" aria-hidden="true" />
            <span>Sudah dibaca</span>
          </span>
        )}
      </div>
    </li>
  )
}

export function CheckHistoryInsights({
  items,
  isPending,
  isError,
  onRetry,
  ackPending,
  onAcknowledge,
  onAcknowledgeAll,
  canManageStock,
  canCreateOrder
}: {
  items: readonly InsightItem[]
  isPending: boolean
  isError: boolean
  onRetry: () => void
  ackPending: boolean
  onAcknowledge: (id: string) => void
  onAcknowledgeAll: (ids: readonly string[]) => void
  canManageStock: boolean
  canCreateOrder: boolean
}) {
  const [filter, setFilter] = useState<InsightFilter>('all')
  const unreadIds = useMemo(
    () => items.filter((item) => !item.acknowledgedAt).map((item) => item.id),
    [items]
  )

  const filtered = useMemo(() => {
    if (filter === 'unread') return items.filter((item) => !item.acknowledgedAt)
    if (filter === 'important') {
      return items.filter((item) => item.severity === 'warning' || item.severity === 'critical')
    }
    return items
  }, [filter, items])

  if (isPending) return <DataLoadingState rows={4} />
  if (isError) return <DataErrorState onRetry={onRetry} />
  if (items.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada catatan pemeriksaan"
        description="Tekan Cek Kondisi Toko di kanan atas untuk memulai. Di HP, tombolnya ada di menu titik tiga."
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup
          value={[filter]}
          onValueChange={(next) => {
            const first = next[0] as InsightFilter | undefined
            if (first) setFilter(first)
          }}
          aria-label="Filter catatan kondisi toko"
        >
          <ToggleGroupItem value="all">Semua ({items.length})</ToggleGroupItem>
          <ToggleGroupItem value="unread">Belum dibaca ({unreadIds.length})</ToggleGroupItem>
          <ToggleGroupItem value="important">Penting</ToggleGroupItem>
        </ToggleGroup>
        {unreadIds.length > 1 && (
          <Button
            type="button"
            variant="outline"
            disabled={ackPending}
            onClick={() => onAcknowledgeAll(unreadIds)}
          >
            Tandai semua dibaca
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <DataEmptyState
          title="Tidak ada catatan di filter ini"
          description="Pilih filter Semua untuk melihat seluruh riwayat kondisi toko."
        />
      ) : (
        <Card className="block gap-0 overflow-hidden rounded-2xl p-0">
          <ul className="flex flex-col divide-y divide-border">
            {filtered.map((item) => (
              <InsightRow
                key={item.id}
                item={item}
                canManageStock={canManageStock}
                canCreateOrder={canCreateOrder}
                ackPending={ackPending}
                onAcknowledge={onAcknowledge}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
