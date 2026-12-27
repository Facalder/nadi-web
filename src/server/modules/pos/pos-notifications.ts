import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { dispatchNotificationSafe } from '@/server/modules/notifications/notifications.service'

export async function emitCheckoutNotifications(
  params: {
    workspaceId: string
    txId: string
    receiptNo: string
    kitchenItemCount: number
    hasLowStock: boolean
    requestId?: string | null
  },
  bindings: RuntimeBindings
): Promise<void> {
  await Promise.all([
    params.kitchenItemCount > 0
      ? dispatchNotificationSafe(
          {
            eventKey: 'pos.kitchen_order_created',
            workspaceId: params.workspaceId,
            txId: params.txId,
            receiptNo: params.receiptNo,
            kitchenItemCount: params.kitchenItemCount,
            requestId: params.requestId
          },
          bindings
        )
      : Promise.resolve(),
    params.hasLowStock
      ? dispatchNotificationSafe(
          {
            eventKey: 'stock.low_threshold_reached',
            workspaceId: params.workspaceId,
            txId: params.txId,
            receiptNo: params.receiptNo,
            requestId: params.requestId
          },
          bindings
        )
      : Promise.resolve()
  ])
}
