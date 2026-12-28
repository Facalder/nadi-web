'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  ArrowCounterClockwiseIcon,
  CaretDownIcon,
  CaretUpIcon,
  CheckCircleIcon,
  CookingPotIcon,
  PackageIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Panel } from '@/components/ui/panel'
import { formatDateTimeId, ORDER_TYPE_LABELS, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { formatQueueNumber } from '@/shared/phone'
import { cn } from 'cn'
import type { PrepAggregateItem } from '../hooks/kitchen-helpers'
import type { KitchenOrderItem, KitchenProductStockItem } from '../types'

const LIMITS = { prep: 5, stock: 4, recent: 3 } as const

function ExpandListButton({
  total,
  limit,
  unitLabel,
  expanded,
  onToggle
}: {
  total: number
  limit: number
  unitLabel: string
  expanded: boolean
  onToggle: () => void
}) {
  if (total <= limit) return null
  return (
    <Button
      type="button"
      variant="ghost"
      aria-expanded={expanded}
      onClick={onToggle}
      className="w-full justify-center gap-1.5 text-xs"
    >
      {expanded ? <CaretUpIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
      <span>
        {expanded ? 'Tampilkan lebih ringkas' : `Lihat ${total - limit} ${unitLabel} lainnya`}
      </span>
    </Button>
  )
}

function RailHeader({ icon, title, right }: { icon: ReactNode; title: string; right: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>
      {right}
    </div>
  )
}

export function PrepBatchSection({ items }: { items: readonly PrepAggregateItem[] }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? items : items.slice(0, LIMITS.prep)

  return (
    <Panel variant="muted" className="flex flex-col gap-2.5 p-4">
      <RailHeader
        icon={<CookingPotIcon weight="duotone" className="size-4" aria-hidden="true" />}
        title="Perlu dibuat sekarang"
        right={
          <span className="type-numeric text-xs text-muted-foreground">{items.length} menu</span>
        }
      />
      {items.length === 0 ? (
        <DataEmptyState
          title="Belum ada antrean racik"
          description="Ringkasan jumlah per menu tampil otomatis di sini."
          className="p-5"
        />
      ) : (
        <>
          <Card
            className={cn(
              'block gap-0 overflow-hidden rounded-xl p-0',
              expanded && 'max-h-72 overflow-y-auto'
            )}
          >
            <ul className="flex flex-col divide-y divide-border">
              {visible.map((item) => (
                <li
                  key={item.name}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium text-foreground">{item.name}</span>
                    <span className="text-xs text-muted-foreground">{item.orderCount} pesanan</span>
                  </div>
                  <Badge variant="secondary" className="type-numeric shrink-0 font-semibold">
                    ×{item.qty}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
          <ExpandListButton
            total={items.length}
            limit={LIMITS.prep}
            unitLabel="menu"
            expanded={expanded}
            onToggle={() => setExpanded((prev) => !prev)}
          />
        </>
      )}
    </Panel>
  )
}

export function KitchenStockSection(props: {
  canReadProducts: boolean
  isPending: boolean
  lowStockItems: readonly KitchenProductStockItem[]
}) {
  const routes = useDashboardRoutes()
  const [expanded, setExpanded] = useState(false)
  if (!props.canReadProducts) return null

  const sorted = [...props.lowStockItems].sort((a, b) => a.availableQty - b.availableQty)
  const visible = expanded ? sorted : sorted.slice(0, LIMITS.stock)

  return (
    <Panel variant="muted" className="flex flex-col gap-2.5 p-4">
      <RailHeader
        icon={<PackageIcon weight="duotone" className="size-4" aria-hidden="true" />}
        title="Stok dapur menipis"
        right={
          <Button variant="ghost" nativeButton={false} render={<Link href={routes.PRODUCTS} />}>
            Lihat stok
          </Button>
        }
      />
      {props.isPending ? (
        <p className="text-xs text-muted-foreground">Memeriksa stok menu dan bahan…</p>
      ) : sorted.length === 0 ? (
        <DataEmptyState
          title="Stok dapur aman"
          description="Seluruh menu dapur dan bahan baku masih di atas batas aman."
          className="p-5"
        />
      ) : (
        <>
          <Card
            className={cn(
              'block gap-0 overflow-hidden rounded-xl p-0',
              expanded && 'max-h-64 overflow-y-auto'
            )}
          >
            <ul className="flex flex-col divide-y divide-border">
              {visible.map((prod) => (
                <li
                  key={prod.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                >
                  <span className="truncate text-foreground">{prod.name}</span>
                  <Badge
                    variant={prod.availableQty <= 0 ? 'destructive' : 'secondary'}
                    className="type-numeric shrink-0"
                  >
                    {prod.availableQty <= 0
                      ? 'Habis'
                      : `Sisa ${prod.availableQty} ${PRODUCT_UNIT_LABELS[prod.unit]}`}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
          <ExpandListButton
            total={sorted.length}
            limit={LIMITS.stock}
            unitLabel="item"
            expanded={expanded}
            onToggle={() => setExpanded((prev) => !prev)}
          />
        </>
      )}
    </Panel>
  )
}

export function RecentRecallSection({
  orders,
  pendingTxIds,
  onRecall
}: {
  orders: readonly KitchenOrderItem[]
  pendingTxIds: ReadonlySet<string>
  onRecall: (txId: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? orders : orders.slice(0, LIMITS.recent)

  return (
    <Panel variant="muted" className="flex flex-col gap-2.5 p-4">
      <RailHeader
        icon={<CheckCircleIcon weight="duotone" className="size-4" aria-hidden="true" />}
        title="Baru selesai (60 mnt)"
        right={
          <span className="type-numeric text-xs text-muted-foreground">{orders.length} struk</span>
        }
      />
      {orders.length === 0 ? (
        <DataEmptyState
          title="Belum ada pesanan selesai"
          description="Pesanan selesai 60 menit terakhir bisa dipanggil ulang dari sini."
          className="p-5"
        />
      ) : (
        <>
          <Card
            className={cn(
              'block gap-0 overflow-hidden rounded-xl p-0',
              expanded && 'max-h-80 overflow-y-auto'
            )}
          >
            <ul className="flex flex-col divide-y divide-border">
              {visible.map((order) => {
                const qty = order.items.reduce((sum, item) => sum + item.qty, 0)
                const queueLabel = formatQueueNumber(order.queueNumber, order.receiptNo)
                return (
                  <li key={order.id} className="flex flex-col gap-1.5 px-3 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-mono font-semibold text-foreground">
                        {queueLabel}
                        {order.customerName ? ` · ${order.customerName}` : ''}
                      </span>
                      <span className="text-muted-foreground">
                        {ORDER_TYPE_LABELS[order.orderType]} · {qty} porsi
                      </span>
                    </div>
                    <span className="truncate text-muted-foreground">
                      {order.items.map((l) => `${l.productNameSnapshot} ×${l.qty}`).join(', ')}
                    </span>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-muted-foreground">
                        {formatDateTimeId(order.transactedAt)}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={pendingTxIds.has(order.id)}
                        onClick={() => onRecall(order.id)}
                        className="gap-1.5"
                      >
                        <ArrowCounterClockwiseIcon aria-hidden="true" />
                        <span>Panggil Ulang</span>
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
          <ExpandListButton
            total={orders.length}
            limit={LIMITS.recent}
            unitLabel="struk"
            expanded={expanded}
            onToggle={() => setExpanded((prev) => !prev)}
          />
        </>
      )}
    </Panel>
  )
}
