'use client'

import { Panel } from '@/components/ui/panel'
import { CheckIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatNumberId, ORDER_TYPE_LABELS } from '@/shared/format'
import type { KitchenOrderFilter, KitchenOrderItem, KitchenStageStatus } from '../types'
import { ALL_STATION_CATEGORY, type PrepAggregateItem } from '../hooks/kitchen-helpers'
import { KitchenTicketCard } from './kitchen-ticket-card'

const ORDER_FILTER_OPTIONS: ReadonlyArray<{ value: KitchenOrderFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'dine_in', label: ORDER_TYPE_LABELS.dine_in },
  { value: 'takeaway', label: ORDER_TYPE_LABELS.takeaway }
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
  totalPortions: number
  filter: KitchenOrderFilter
  onFilterChange: (next: KitchenOrderFilter) => void
  categories: readonly string[]
  stationCategory: string
  onStationCategoryChange: (next: string) => void
  lastSyncedLabel: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex max-w-full items-center gap-2 overflow-x-auto p-0.5">
          <div
            role="group"
            aria-label="Filter tipe pesanan"
            className="flex shrink-0 items-center gap-1.5"
          >
            {ORDER_FILTER_OPTIONS.map((opt) => {
              const active = props.filter === opt.value
              return (
                <Button
                  key={opt.value}
                  type="button"
                  variant={active ? 'secondary' : 'outline'}
                  aria-pressed={active}
                  onClick={() => props.onFilterChange(opt.value)}
                  className="gap-1.5 active:scale-[0.98] active:duration-75"
                >
                  {active && <CheckIcon aria-hidden="true" />}
                  {opt.label}
                </Button>
              )
            })}
          </div>

          {props.categories.length > 1 && (
            <div
              role="group"
              aria-label="Filter stasiun kategori"
              className="flex shrink-0 items-center gap-1.5 border-l border-border pl-2"
            >
              <Button
                type="button"
                variant={props.stationCategory === ALL_STATION_CATEGORY ? 'secondary' : 'ghost'}
                aria-pressed={props.stationCategory === ALL_STATION_CATEGORY}
                onClick={() => props.onStationCategoryChange(ALL_STATION_CATEGORY)}
                className="gap-1.5"
              >
                {props.stationCategory === ALL_STATION_CATEGORY && <CheckIcon aria-hidden="true" />}
                Semua Stasiun
              </Button>
              {props.categories.map((cat) => {
                const active = props.stationCategory === cat
                return (
                  <Button
                    key={cat}
                    type="button"
                    variant={active ? 'secondary' : 'ghost'}
                    aria-pressed={active}
                    onClick={() => props.onStationCategoryChange(cat)}
                    className="gap-1.5"
                  >
                    {active && <CheckIcon aria-hidden="true" />}
                    {cat}
                  </Button>
                )
              })}
            </div>
          )}
        </div>

        <span className="type-numeric text-xs text-muted-foreground">
          {formatNumberId(props.totalPortions)} porsi perlu dibuat · Sinkron {props.lastSyncedLabel}
        </span>
      </div>
    </div>
  )
}

export function KitchenPrepStrip({ items }: { items: readonly PrepAggregateItem[] }) {
  if (items.length === 0) return null
  return (
    <section
      aria-label="Perlu dibuat sekarang"
      className="flex shrink-0 items-center gap-2 overflow-x-auto text-sm xl:hidden"
    >
      <h2 className="shrink-0 text-xs font-semibold text-muted-foreground">Perlu dibuat</h2>
      <ul className="flex items-center gap-1.5">
        {items.map((item) => (
          <li
            key={item.name}
            className="shrink-0 rounded-lg border border-border bg-popover px-2.5 py-1"
          >
            {item.name} <span className="type-numeric font-bold">×{item.qty}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function KitchenStageColumn(props: {
  title: string
  emptyText: string
  orders: readonly KitchenOrderItem[]
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  pendingTxId: string | null
  onToggleLine: (lineId: string) => void
  onChangeStage: (txId: string, nextStatus: KitchenStageStatus) => void
}) {
  return (
    <Panel variant="muted" className="flex min-h-72 flex-col gap-3 p-3.5">
      <div className="sr-only lg:not-sr-only lg:flex lg:items-center lg:justify-between lg:gap-2 lg:px-0.5">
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
              onChangeStage={props.onChangeStage}
            />
          ))}
        </div>
      )}
    </Panel>
  )
}

export function KitchenKanbanBoard(props: {
  queued: readonly KitchenOrderItem[]
  preparing: readonly KitchenOrderItem[]
  ready: readonly KitchenOrderItem[]
  activeStage: 'queued' | 'preparing' | 'ready'
  onStageChange: (next: 'queued' | 'preparing' | 'ready') => void
  nowMs: number
  checkedLineIds: ReadonlySet<string>
  pendingTxId: string | null
  onToggleLine: (lineId: string) => void
  onChangeStage: (txId: string, nextStatus: KitchenStageStatus) => void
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
            onChangeStage={props.onChangeStage}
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
        <TabsList aria-label="Tahapan antrean dapur" className="w-full">
          {STAGE_META.map((stage) => (
            <TabsTrigger
              key={stage.key}
              value={stage.key}
              className="min-h-9 min-w-0 shrink flex-col gap-0 px-1 text-xs leading-tight whitespace-normal"
            >
              <span>{stage.title}</span>
              <span className="type-numeric text-xs opacity-75">({byStage[stage.key].length})</span>
            </TabsTrigger>
          ))}
        </TabsList>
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
              onChangeStage={props.onChangeStage}
            />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}
