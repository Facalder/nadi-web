'use client'

import type { ReactNode } from 'react'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import type { PrepAggregateItem } from '../hooks/kitchen-helpers'
import type { KitchenOrderItem, KitchenProductStockItem } from '../types'
import {
  KitchenStockSection,
  PrepBatchSection,
  RecentRecallSection
} from './kitchen-side-rail-sections'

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
