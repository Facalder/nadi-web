'use client'

import { WarningOctagonIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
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
        return (
          <Alert key={order.id} variant="destructive" role="alert">
            <WarningOctagonIcon weight="duotone" aria-hidden="true" />
            <AlertTitle className="flex flex-wrap items-center gap-2">
              <span>DIBATALKAN · {queueLabel}</span>
              {order.customerName && <Badge variant="destructive">{order.customerName}</Badge>}
              {order.tableLabel && <Badge variant="outline">Meja {order.tableLabel}</Badge>}
              <Badge variant="outline">{ORDER_TYPE_LABELS[order.orderType]}</Badge>
            </AlertTitle>
            <AlertDescription className="flex flex-col gap-1">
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
