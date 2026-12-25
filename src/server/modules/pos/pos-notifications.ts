import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { emitWorkspaceNotificationSafe } from '@/server/modules/notifications/notifications.service'
import { ROUTES } from '@/shared/routes'

export async function emitCheckoutNotifications(
  params: {
    workspaceId: string
    txId: string
    receiptNo: string
    kitchenItemCount: number
    hasLowStock: boolean
  },
  bindings: RuntimeBindings
): Promise<void> {
  await Promise.all([
    params.kitchenItemCount > 0
      ? emitWorkspaceNotificationSafe(
          {
            workspaceId: params.workspaceId,
            permissionScope: 'pos:kitchen',
            category: 'pos_kitchen',
            severity: 'info',
            title: `Pesanan dapur baru ${params.receiptNo}`,
            body: `${params.kitchenItemCount} item menunggu dibuat di antrean dapur.`,
            actionUrl: ROUTES.KITCHEN,
            entityType: 'pos_transaction',
            entityId: params.txId
          },
          bindings
        )
      : Promise.resolve(),
    params.hasLowStock
      ? emitWorkspaceNotificationSafe(
          {
            workspaceId: params.workspaceId,
            permissionScope: 'products:read',
            category: 'stock_alert',
            severity: 'warning',
            title: 'Stok barang menipis',
            body: `Transaksi ${params.receiptNo} membuat stok beberapa barang mencapai batas minimum.`,
            actionUrl: ROUTES.PRODUCTS,
            entityType: 'pos_transaction',
            entityId: params.txId
          },
          bindings
        )
      : Promise.resolve()
  ])
}
