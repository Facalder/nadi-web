'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  CheckCircleIcon,
  CookingPotIcon,
  InfoIcon,
  ListBulletsIcon,
  PackageIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon
} from '@phosphor-icons/react'
import { PageHeaderButton, PageHeaderLink } from '@/components/layout/page-header'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { formatDateTimeId, ORDER_TYPE_LABELS, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { ROUTES } from '@/shared/routes'
import type { KitchenProductStockItem, TransactionItem } from '../types'
import type { PrepAggregateItem } from './kitchen-helpers'

function PrepBatchSection({ items }: { items: readonly PrepAggregateItem[] }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CookingPotIcon weight="duotone" className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Perlu dibuat sekarang</h2>
        </div>
        <span className="type-numeric text-xs text-muted-foreground">{items.length} menu</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Belum ada menu yang menunggu diracik. Ringkasan jumlah per menu akan otomatis terhitung di
          sini.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-popover">
          {items.map((item) => (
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
      )}
    </section>
  )
}

function KitchenStockSection(props: {
  canReadProducts: boolean
  isPending: boolean
  lowStockItems: readonly KitchenProductStockItem[]
}) {
  if (!props.canReadProducts) return null
  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PackageIcon weight="duotone" className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Stok dapur menipis</h2>
        </div>
        <Button
          variant="ghost"
          size="xs"
          nativeButton={false}
          render={<Link href={ROUTES.PRODUCTS} />}
        >
          Lihat stok
        </Button>
      </div>
      {props.isPending ? (
        <p className="text-xs text-muted-foreground">Memeriksa stok menu dan bahan…</p>
      ) : props.lowStockItems.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Seluruh menu dapur dan bahan baku masih di atas batas aman.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-popover">
          {props.lowStockItems.map((prod) => (
            <li key={prod.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="truncate text-foreground">{prod.name}</span>
              <Badge
                variant={prod.stockQty <= 0 ? 'destructive' : 'secondary'}
                className="type-numeric shrink-0"
              >
                {prod.stockQty <= 0
                  ? 'Habis'
                  : `Sisa ${prod.stockQty} ${PRODUCT_UNIT_LABELS[prod.unit]}`}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RecentCompletedSection({ orders }: { orders: readonly TransactionItem[] }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircleIcon weight="duotone" className="size-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Baru selesai</h2>
        </div>
        <span className="type-numeric text-xs text-muted-foreground">{orders.length} struk</span>
      </div>
      {orders.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Pesanan yang sudah diserahkan akan tercatat singkat di sini untuk pengecekan ulang.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-popover">
          {orders.slice(0, 6).map((order) => {
            const qty = order.items.reduce((sum, item) => sum + item.qty, 0)
            return (
              <li key={order.id} className="flex flex-col gap-0.5 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-mono font-semibold text-foreground">{order.receiptNo}</span>
                  <span className="text-muted-foreground">
                    {ORDER_TYPE_LABELS[order.orderType]} · {qty} porsi
                  </span>
                </div>
                <span className="truncate text-muted-foreground">
                  {order.items.map((l) => `${l.productNameSnapshot} ×${l.qty}`).join(', ')}
                </span>
                <span className="text-muted-foreground">
                  {formatDateTimeId(order.transactedAt)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function KitchenHeaderControls(props: {
  soundEnabled: boolean
  onToggleSound: () => void
  onOpenRail: () => void
  isFetching: boolean
  onRefresh: () => void
  canPos: boolean
}) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-pressed={props.soundEnabled}
        onClick={props.onToggleSound}
        className="gap-1.5 active:scale-[0.98] active:duration-75"
      >
        {props.soundEnabled ? (
          <SpeakerHighIcon weight="duotone" aria-hidden="true" />
        ) : (
          <SpeakerSlashIcon weight="duotone" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {props.soundEnabled ? 'Suara Aktif' : 'Suara Mati'}
        </span>
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={props.onOpenRail}
        className="gap-1.5 xl:hidden"
      >
        <ListBulletsIcon weight="duotone" aria-hidden="true" />
        <span>Ringkasan</span>
      </Button>
      <PageHeaderButton disabled={props.isFetching} onClick={props.onRefresh}>
        {props.isFetching ? 'Memuat…' : 'Muat Ulang'}
      </PageHeaderButton>
      {props.canPos && (
        <PageHeaderLink href={ROUTES.POS} variant="outline">
          Buka Kasir
        </PageHeaderLink>
      )}
    </>
  )
}

export function NoKitchenMenuAlert() {
  return (
    <Alert variant="info" role="status">
      <InfoIcon aria-hidden="true" />
      <AlertTitle>Belum ada menu yang ditandai Perlu Dapur</AlertTitle>
      <AlertDescription>
        Pesanan dari Kasir hanya masuk ke layar ini jika produknya mengaktifkan opsi perlu disiapkan
        di dapur.
      </AlertDescription>
      <AlertAction>
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={ROUTES.PRODUCTS} />}
        >
          Atur di Barang & Stok
        </Button>
      </AlertAction>
    </Alert>
  )
}

export function KitchenRailDrawer(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Ringkasan & Stok Dapur</SheetTitle>
          <SheetDescription>
            Rekap porsi yang perlu dibuat, bahan menipis, dan pesanan yang baru selesai.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">{props.children}</div>
      </SheetContent>
    </Sheet>
  )
}

export function KitchenSideRail(props: {
  prepItems: readonly PrepAggregateItem[]
  canReadProducts: boolean
  productsPending: boolean
  lowStockItems: readonly KitchenProductStockItem[]
  recentOrders: readonly TransactionItem[]
}) {
  return (
    <aside aria-label="Ringkasan produksi dan stok dapur" className="flex flex-col gap-4">
      <PrepBatchSection items={props.prepItems} />
      <KitchenStockSection
        canReadProducts={props.canReadProducts}
        isPending={props.productsPending}
        lowStockItems={props.lowStockItems}
      />
      <RecentCompletedSection orders={props.recentOrders} />
    </aside>
  )
}
