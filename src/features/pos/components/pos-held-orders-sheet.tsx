'use client'

import { Item } from '@/components/ui/item'
import { ArrowCounterClockwiseIcon, TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { ConfirmActionDialog, DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { formatDateTimeId, formatIdr, ORDER_TYPE_LABELS } from '@/shared/format'
import type { PosHeldOrder } from '../hooks/pos-cart-store'

function HeldOrderCard({
  order,
  onRestore,
  onRequestDelete
}: {
  order: PosHeldOrder
  onRestore: () => void
  onRequestDelete: () => void
}) {
  const qty = order.draft.lines.reduce((sum, line) => sum + line.qty, 0)
  const subtotal = order.draft.lines.reduce((sum, line) => sum + line.unitPriceIdr * line.qty, 0)

  return (
    <Item
      variant="outline"
      render={<li />}
      className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5 flex-nowrap items-stretch"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{order.label}</p>
          <p className="text-xs text-muted-foreground">
            {ORDER_TYPE_LABELS[order.draft.orderType]}
            {order.draft.tableLabel ? ` · Meja ${order.draft.tableLabel}` : ''} ·{' '}
            {formatDateTimeId(order.savedAt)}
          </p>
        </div>
        <Badge variant="secondary" className="type-numeric shrink-0">
          {qty} item
        </Badge>
      </div>
      <p className="line-clamp-2 text-xs text-muted-foreground">
        {order.draft.lines.map((line) => `${line.product.name} ×${line.qty}`).join(', ')}
      </p>
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Hapus pesanan tertahan ${order.label}`}
          onClick={onRequestDelete}
          className="text-muted-foreground hover:text-destructive"
        >
          <TrashIcon aria-hidden="true" />
        </Button>
        <div className="flex items-center gap-3">
          <span className="type-numeric text-sm font-semibold text-foreground">
            {formatIdr(subtotal)}
          </span>
          <Button type="button" variant="outline" onClick={onRestore} className="gap-1.5">
            <ArrowCounterClockwiseIcon aria-hidden="true" />
            <span>Lanjutkan</span>
          </Button>
        </div>
      </div>
    </Item>
  )
}

export function PosHeldOrdersSheet({
  open,
  onOpenChange,
  orders,
  onRestore,
  onDelete
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  orders: readonly PosHeldOrder[]
  onRestore: (id: string) => void
  onDelete: (id: string) => void
}) {
  const [deleteTarget, setDeleteTarget] = useState<PosHeldOrder | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Pesanan Tertahan ({orders.length})</SheetTitle>
          <SheetDescription>
            Tersimpan di perangkat ini. Lanjutkan pesanan kapan saja tanpa mengetik ulang.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-3 p-5">
          {orders.length === 0 ? (
            <DataEmptyState
              title="Belum ada pesanan tertahan"
              description="Gunakan tombol Tahan di keranjang jika pembeli belum siap membayar."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {orders.map((order) => (
                <HeldOrderCard
                  key={order.id}
                  order={order}
                  onRestore={() => {
                    onRestore(order.id)
                    onOpenChange(false)
                  }}
                  onRequestDelete={() => {
                    setDeleteTarget(order)
                    setConfirmingDelete(true)
                  }}
                />
              ))}
            </ul>
          )}
        </div>
        <ConfirmActionDialog
          open={confirmingDelete}
          onOpenChange={setConfirmingDelete}
          title="Hapus pesanan tertahan?"
          description={`Pesanan "${deleteTarget?.label ?? ''}" akan hilang dari perangkat ini.`}
          confirmLabel="Hapus Pesanan"
          destructive
          onConfirm={() => {
            if (deleteTarget) onDelete(deleteTarget.id)
            setConfirmingDelete(false)
          }}
        />
      </SheetContent>
    </Sheet>
  )
}
