'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { PosOrderType } from '@/shared/enums'
import { formatNumberId, ORDER_TYPE_LABELS } from '@/shared/format'
import type { TransactionItem } from '../types'
import { KitchenTicketCard } from './kitchen-ticket-card'

export type KitchenOrderFilter = 'all' | PosOrderType

const ORDER_FILTER_OPTIONS: ReadonlyArray<{ value: KitchenOrderFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'dine_in', label: ORDER_TYPE_LABELS.dine_in },
  { value: 'takeaway', label: ORDER_TYPE_LABELS.takeaway },
  { value: 'retail', label: ORDER_TYPE_LABELS.retail }
]

const STAGE_META = [
  {
    key: 'queued' as const,
    title: 'Menunggu',
    emptyText: 'Belum ada pesanan baru yang menunggu diproses.'
  },
  {
    key: 'preparing' as const,
    title: 'Sedang Dibuat',
    emptyText: 'Belum ada pesanan yang sedang diracik atau dimasak.'
  },
  {
    key: 'ready' as const,
    title: 'Siap Diambil',
    emptyText: 'Belum ada pesanan yang menunggu diserahkan ke pelanggan.'
  }
] as const

export function KitchenKpiFilterBar(props: {
  queuedCount: number
  preparingCount: number
  readyCount: number
  totalPortions: number
  filter: KitchenOrderFilter
  onFilterChange: (next: KitchenOrderFilter) => void
  lastSyncedLabel: string
}) {
  const stats = [
    { label: 'Menunggu', value: props.queuedCount },
    { label: 'Sedang Dibuat', value: props.preparingCount },
    { label: 'Siap Diambil', value: props.readyCount },
    { label: 'Total Porsi Aktif', value: props.totalPortions }
  ]
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="flex flex-col gap-0.5 rounded-xl border border-border bg-popover px-3.5 py-2.5"
          >
            <span className="text-xs text-muted-foreground">{item.label}</span>
            <span className="type-heading type-numeric text-foreground">
              {formatNumberId(item.value)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter tipe pesanan"
          className="flex flex-wrap items-center gap-1.5"
        >
          {ORDER_FILTER_OPTIONS.map((opt) => {
            const active = props.filter === opt.value
            return (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                aria-pressed={active}
                onClick={() => props.onFilterChange(opt.value)}
                className="active:scale-[0.98] active:duration-75"
              >
                {opt.label}
              </Button>
            )
          })}
        </div>
        <span className="type-numeric text-xs text-muted-foreground">
          Sinkron otomatis tiap 15 dtk · {props.lastSyncedLabel}
        </span>
      </div>
    </div>
  )
}

function KitchenStageColumn(props: {
  title: string
  emptyText: string
  orders: readonly TransactionItem[]
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  pendingTxId: string | null
  onToggleLine: (lineId: string) => void
  onAdvance: (txId: string, nextStatus: 'preparing' | 'ready' | 'completed') => void
}) {
  return (
    <section className="flex min-h-72 flex-col gap-3 rounded-2xl border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-sm font-semibold text-foreground">{props.title}</h2>
        <Badge variant="secondary" className="type-numeric">
          {props.orders.length}
        </Badge>
      </div>
      {props.orders.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border bg-popover/50 p-6 text-center">
          <p className="max-w-52 text-xs leading-relaxed text-muted-foreground">
            {props.emptyText}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {props.orders.map((order) => (
            <KitchenTicketCard
              key={order.id}
              order={order}
              nowMs={props.nowMs}
              checkedLineIds={props.checkedLineIds}
              isUpdating={props.pendingTxId === order.id}
              onToggleLine={props.onToggleLine}
              onAdvance={props.onAdvance}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export function KitchenKanbanBoard(props: {
  queued: readonly TransactionItem[]
  preparing: readonly TransactionItem[]
  ready: readonly TransactionItem[]
  activeStage: 'queued' | 'preparing' | 'ready'
  onStageChange: (next: 'queued' | 'preparing' | 'ready') => void
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  pendingTxId: string | null
  onToggleLine: (lineId: string) => void
  onAdvance: (txId: string, nextStatus: 'preparing' | 'ready' | 'completed') => void
}) {
  const byStage = {
    queued: props.queued,
    preparing: props.preparing,
    ready: props.ready
  }

  return (
    <>
      <div className="hidden grid-cols-3 items-start gap-4 lg:grid">
        {STAGE_META.map((stage) => (
          <KitchenStageColumn
            key={stage.key}
            title={stage.title}
            emptyText={stage.emptyText}
            orders={byStage[stage.key]}
            nowMs={props.nowMs}
            checkedLineIds={props.checkedLineIds}
            pendingTxId={props.pendingTxId}
            onToggleLine={props.onToggleLine}
            onAdvance={props.onAdvance}
          />
        ))}
      </div>

      <Tabs
        value={props.activeStage}
        onValueChange={(next) => {
          if (next === 'queued' || next === 'preparing' || next === 'ready') {
            props.onStageChange(next)
          }
        }}
        className="flex flex-col gap-3 lg:hidden"
      >
        <div className="overflow-x-auto pb-1">
          <TabsList aria-label="Tahapan antrean dapur" className="w-full">
            {STAGE_META.map((stage) => (
              <TabsTrigger key={stage.key} value={stage.key}>
                <span>{stage.title}</span>
                <span className="type-numeric text-xs opacity-75">
                  ({byStage[stage.key].length})
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {STAGE_META.map((stage) => (
          <TabsContent key={stage.key} value={stage.key}>
            <KitchenStageColumn
              title={stage.title}
              emptyText={stage.emptyText}
              orders={byStage[stage.key]}
              nowMs={props.nowMs}
              checkedLineIds={props.checkedLineIds}
              pendingTxId={props.pendingTxId}
              onToggleLine={props.onToggleLine}
              onAdvance={props.onAdvance}
            />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}
