'use client'

import { WarningOctagonIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ORDER_TYPE_LABELS } from '@/shared/format'
import { formatQueueNumber } from '@/shared/phone'
import type { KitchenOrderItem } from '../types'

export function KitchenVoidAlerts({
  orders,
  onAcknowledge
}: {
  orders: readonly KitchenOrderItem[]
  onAcknowledge: (txId: string) => void
}) {
  if (orders.length === 0) return null

  return (
    <section aria-label="Pesanan dibatalkan" className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {orders.map((order) => {
        const queueLabel = formatQueueNumber(order.queueNumber, order.receiptNo)
        const metaText = [
          order.customerName,
          order.tableLabel ? `Meja ${order.tableLabel}` : null,
          ORDER_TYPE_LABELS[order.orderType]
        ]
          .filter(Boolean)
          .join(' · ')
        return (
          <Alert key={order.id} variant="destructive" role="alert">
            <WarningOctagonIcon weight="duotone" aria-hidden="true" />
            <AlertTitle>DIBATALKAN · {queueLabel}</AlertTitle>
            <AlertDescription className="flex flex-col gap-1">
              <span className="text-xs font-medium text-foreground">{metaText}</span>
              <span>
                {order.items.map((line) => `${line.productNameSnapshot} ×${line.qty}`).join(', ')}
              </span>
              {order.voidReason && <span className="font-medium">Alasan: {order.voidReason}</span>}
            </AlertDescription>
            <AlertAction>
              <Button type="button" variant="outline" onClick={() => onAcknowledge(order.id)}>
                Tutup / Sudah Tahu
              </Button>
            </AlertAction>
          </Alert>
        )
      })}
    </section>
  )
}
