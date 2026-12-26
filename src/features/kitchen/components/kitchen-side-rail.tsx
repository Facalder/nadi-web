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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/ui/panel'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { formatDateTimeId, ORDER_TYPE_LABELS, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { formatQueueNumber } from '@/shared/phone'
import type { PrepAggregateItem } from '../hooks/kitchen-helpers'
import type { KitchenOrderItem, KitchenProductStockItem } from '../types'

const PREP_LIMIT = 5
const STOCK_LIMIT = 4
const RECENT_LIMIT = 3

function railListClass(expanded: boolean, maxHeightClass: string) {
  return expanded
    ? `flex ${maxHeightClass} flex-col divide-y divide-border overflow-y-auto rounded-xl border border-border bg-popover inset-shadow-ui-surface`
    : 'flex flex-col divide-y divide-border rounded-xl border border-border bg-popover inset-shadow-ui-surface'
}

function ExpandListButton(props: {
  total: number
  limit: number
  unitLabel: string
  expanded: boolean
  onToggle: () => void
}) {
  if (props.total <= props.limit) return null
  return (
    <Button
      type="button"
      variant="ghost"
      aria-expanded={props.expanded}
      onClick={props.onToggle}
      className="w-full justify-center gap-1.5 text-xs text-muted-foreground"
    >
      {props.expanded ? <CaretUpIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
      <span>
        {props.expanded
          ? 'Tampilkan lebih ringkas'
          : `Lihat ${props.total - props.limit} ${props.unitLabel} lainnya`}
      </span>
    </Button>
  )
}

function PrepBatchSection({ items }: { items: readonly PrepAggregateItem[] }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? items : items.slice(0, PREP_LIMIT)

  return (
    <Panel variant="muted" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CookingPotIcon weight="duotone" className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Perlu dibuat sekarang</h2>
        </div>
        <span className="type-numeric text-xs text-muted-foreground">{items.length} menu</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Belum ada menu yang menunggu diracik. Ringkasan jumlah per menu tampil otomatis di sini.
        </p>
      ) : (
        <>
          <ul className={railListClass(expanded, 'max-h-72')}>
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
          <ExpandListButton
            total={items.length}
            limit={PREP_LIMIT}
            unitLabel="menu"
            expanded={expanded}
            onToggle={() => setExpanded((prev) => !prev)}
          />
        </>
      )}
    </Panel>
  )
}

function KitchenStockSection(props: {
  canReadProducts: boolean
  isPending: boolean
  lowStockItems: readonly KitchenProductStockItem[]
}) {
  const routes = useDashboardRoutes()
  const [expanded, setExpanded] = useState(false)
  if (!props.canReadProducts) return null

  const sorted = [...props.lowStockItems].sort((a, b) => a.availableQty - b.availableQty)
  const visible = expanded ? sorted : sorted.slice(0, STOCK_LIMIT)

  return (
    <Panel variant="muted" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PackageIcon weight="duotone" className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Stok dapur menipis</h2>
        </div>
        <Button variant="ghost" nativeButton={false} render={<Link href={routes.PRODUCTS} />}>
          Lihat stok
        </Button>
      </div>
      {props.isPending ? (
        <p className="text-xs text-muted-foreground">Memeriksa stok menu dan bahan…</p>
      ) : sorted.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Seluruh menu dapur dan bahan baku masih di atas batas aman.
        </p>
      ) : (
        <>
          <ul className={railListClass(expanded, 'max-h-64')}>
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
          <ExpandListButton
            total={sorted.length}
            limit={STOCK_LIMIT}
            unitLabel="item"
            expanded={expanded}
            onToggle={() => setExpanded((prev) => !prev)}
          />
        </>
      )}
    </Panel>
  )
}

function RecentRecallSection({
  orders,
  pendingTxIds,
  onRecall
}: {
  orders: readonly KitchenOrderItem[]
  pendingTxIds: ReadonlySet<string>
  onRecall: (txId: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? orders : orders.slice(0, RECENT_LIMIT)

  return (
    <Panel variant="muted" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircleIcon weight="duotone" className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Baru selesai (60 mnt)</h2>
        </div>
        <span className="type-numeric text-xs text-muted-foreground">{orders.length} struk</span>
      </div>
      {orders.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Pesanan yang selesai dalam 60 menit terakhir bisa dipanggil ulang ke Siap Diambil dari
          sini.
        </p>
      ) : (
        <>
          <ul className={railListClass(expanded, 'max-h-80')}>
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
          <ExpandListButton
            total={orders.length}
            limit={RECENT_LIMIT}
            unitLabel="struk"
            expanded={expanded}
            onToggle={() => setExpanded((prev) => !prev)}
          />
        </>
      )}
    </Panel>
  )
}

export function KitchenRailDrawer(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>Ringkasan &amp; Panggil Ulang</SheetTitle>
          <SheetDescription>
            Rekap porsi yang perlu diracik, stok menipis, dan pesanan selesai 60 menit terakhir.
          </SheetDescription>
        </SheetHeader>
        <SheetBody>{props.children}</SheetBody>
      </SheetContent>
    </Sheet>
  )
}

export function KitchenSideRail(props: {
  prepItems: readonly PrepAggregateItem[]
  canReadProducts: boolean
  productsPending: boolean
  lowStockItems: readonly KitchenProductStockItem[]
  recentOrders: readonly KitchenOrderItem[]
  pendingTxIds: ReadonlySet<string>
  onRecall: (txId: string) => void
}) {
  return (
    <aside aria-label="Ringkasan dapur" className="flex flex-col gap-4">
      <PrepBatchSection items={props.prepItems} />
      <KitchenStockSection
        canReadProducts={props.canReadProducts}
        isPending={props.productsPending}
        lowStockItems={props.lowStockItems}
      />
      <RecentRecallSection
        orders={props.recentOrders}
        pendingTxIds={props.pendingTxIds}
        onRecall={props.onRecall}
      />
    </aside>
  )
}
