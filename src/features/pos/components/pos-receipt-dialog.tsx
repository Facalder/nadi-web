'use client'

import { CheckCircleIcon, PrinterIcon } from '@phosphor-icons/react'
import { ProductImage } from '@/components/layout/product-image'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { useAuthMeQuery } from '@/features/auth'
import { useWorkspaceProfileQuery, type WorkspaceProfile } from '@/features/settings'
import {
  formatDateTimeId,
  formatIdr,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS
} from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import type { PosTransactionResult } from '../types'

function ReceiptStoreHeader({ store }: { store: WorkspaceProfile }) {
  return (
    <>
      <div className="flex flex-col items-center gap-1 text-center">
        {store.logoUrl && (
          <ProductImage
            src={store.logoUrl}
            alt={`Logo ${store.name}`}
            sizes="56px"
            className="size-14 bg-transparent"
            imageClassName="object-contain"
          />
        )}
        <p className="font-semibold text-foreground">{store.name}</p>
        {store.address && (
          <p className="text-xs whitespace-pre-line text-muted-foreground">{store.address}</p>
        )}
        {store.phone && <p className="text-xs text-muted-foreground">Telp. {store.phone}</p>}
      </div>
      <Separator />
    </>
  )
}

export function PosReceiptDialog({
  transaction,
  onClose
}: {
  transaction: PosTransactionResult | null
  onClose: () => void
}) {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const store = useWorkspaceProfileQuery(hasPermission(permissions, 'workspace:read')).data

  return (
    <Dialog
      open={Boolean(transaction)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <CheckCircleIcon weight="duotone" className="size-5" aria-hidden="true" />
            <DialogTitle>Transaksi selesai</DialogTitle>
          </div>
          <DialogDescription>
            {transaction ? (
              <>
                No. Struk <span className="type-mono font-medium">{transaction.receiptNo}</span> ·{' '}
                {formatDateTimeId(transaction.transactedAt)}
              </>
            ) : (
              ''
            )}
          </DialogDescription>
        </DialogHeader>

        {transaction && (
          <div className="px-5 pb-5">
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
              {store && <ReceiptStoreHeader store={store} />}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{ORDER_TYPE_LABELS[transaction.orderType]}</span>
                <span>Bayar via {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}</span>
              </div>
              <Separator />
              <ul className="flex flex-col gap-2">
                {transaction.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{item.productNameSnapshot}</p>
                      <p className="type-numeric text-xs text-muted-foreground">
                        {item.qty} × {formatIdr(item.unitPriceIdr)}
                      </p>
                    </div>
                    <span className="type-numeric shrink-0 font-medium text-foreground">
                      {formatIdr(item.lineTotalIdr)}
                    </span>
                  </li>
                ))}
              </ul>
              <Separator />
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="type-numeric">{formatIdr(transaction.subtotalIdr)}</span>
                </div>
                {transaction.discountIdr > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Diskon promo</span>
                    <span className="type-numeric">-{formatIdr(transaction.discountIdr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-semibold text-foreground">
                  <span>Total</span>
                  <span className="type-numeric">{formatIdr(transaction.totalIdr)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Diterima</span>
                  <span className="type-numeric">{formatIdr(transaction.amountPaidIdr)}</span>
                </div>
                <div className="flex justify-between font-medium text-foreground">
                  <span>Kembalian</span>
                  <span className="type-numeric">{formatIdr(transaction.changeIdr)}</span>
                </div>
              </div>
              {transaction.notes && (
                <>
                  <Separator />
                  <p className="text-xs text-muted-foreground">Catatan: {transaction.notes}</p>
                </>
              )}
              {store?.receiptFooter && (
                <>
                  <Separator />
                  <p className="text-center text-xs whitespace-pre-line text-muted-foreground">
                    {store.receiptFooter}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => window.print()} className="gap-2">
            <PrinterIcon aria-hidden="true" />
            <span>Cetak Struk</span>
          </Button>
          <Button type="button" onClick={onClose}>
            Transaksi Baru
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
