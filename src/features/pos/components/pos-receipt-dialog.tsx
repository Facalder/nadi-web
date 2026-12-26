'use client'

import { CheckCircleIcon, PlusIcon, PrinterIcon } from '@phosphor-icons/react'
import { useRef } from 'react'
import { OrderLineDetails } from '@/components/layout/order-line-details'
import { ProductImage } from '@/components/layout/product-image'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { formatQueueNumber } from '@/shared/phone'
import type { PosTransactionResult } from '../types'

function triggerThermalPrint() {
  document.body.classList.add('printing-receipt')
  const cleanup = () => {
    document.body.classList.remove('printing-receipt')
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.print()
  window.setTimeout(cleanup, 1500)
}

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

function ReceiptTotals({ transaction }: { transaction: PosTransactionResult }) {
  return (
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
      {transaction.serviceIdr > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Biaya layanan</span>
          <span className="type-numeric">{formatIdr(transaction.serviceIdr)}</span>
        </div>
      )}
      {transaction.taxIdr > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Pajak</span>
          <span className="type-numeric">{formatIdr(transaction.taxIdr)}</span>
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
  )
}

function ReceiptPaper({
  transaction,
  store
}: {
  transaction: PosTransactionResult
  store: WorkspaceProfile | undefined
}) {
  return (
    <Card size="sm" data-thermal-receipt="" className="bg-popover py-4 text-sm">
      <CardContent className="flex flex-col items-stretch gap-3">
        {store && <ReceiptStoreHeader store={store} />}
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-xs tracking-wide text-muted-foreground uppercase">
            Nomor Antrean
          </span>
          <span className="type-heading type-mono text-2xl font-bold text-foreground">
            {formatQueueNumber(transaction.queueNumber, transaction.receiptNo)}
          </span>
          {transaction.customerName && (
            <p className="text-sm font-medium text-foreground">
              Pemesan: {transaction.customerName}
            </p>
          )}
          {transaction.status === 'voided' && <Badge variant="destructive">DIBATALKAN</Badge>}
        </div>
        <Separator />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {ORDER_TYPE_LABELS[transaction.orderType]}
            {transaction.tableLabel && ` · Meja ${transaction.tableLabel}`}
          </span>
          <span>
            {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}
            {transaction.paymentReference ? ` · ${transaction.paymentReference}` : ''}
          </span>
        </div>
        <Separator />
        <ul className="flex flex-col gap-2">
          {transaction.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{item.productNameSnapshot}</p>
                <OrderLineDetails options={item.options} note={item.note} />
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
        <ReceiptTotals transaction={transaction} />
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
      </CardContent>
    </Card>
  )
}

function SaleOutcome({ transaction }: { transaction: PosTransactionResult }) {
  const isCash = transaction.paymentMethod === 'cash'
  return (
    <Card size="sm" className="py-4">
      <CardContent className="flex flex-col items-center gap-1 text-center">
        <span className="text-sm font-medium text-muted-foreground">
          {isCash ? 'Kembalian' : `Lunas via ${PAYMENT_METHOD_LABELS[transaction.paymentMethod]}`}
        </span>
        <span className="type-headline type-numeric text-emerald-700 dark:text-emerald-400">
          {formatIdr(isCash ? transaction.changeIdr : transaction.totalIdr)}
        </span>
        {isCash && (
          <span className="type-numeric text-xs text-muted-foreground">
            Diterima {formatIdr(transaction.amountPaidIdr)} · Total{' '}
            {formatIdr(transaction.totalIdr)}
          </span>
        )}
      </CardContent>
    </Card>
  )
}

export function PosReceiptDialog({
  transaction,
  isNewSale,
  onClose
}: {
  transaction: PosTransactionResult | null
  isNewSale: boolean
  onClose: () => void
}) {
  const permissions = useAuthMeQuery(true).data?.activeWorkspace?.effectivePermissions ?? []
  const store = useWorkspaceProfileQuery(hasPermission(permissions, 'workspace:read')).data
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={Boolean(transaction)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md" initialFocus={closeButtonRef}>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <CheckCircleIcon weight="duotone" className="size-5 text-primary" aria-hidden="true" />
            <DialogTitle>{isNewSale ? 'Pembayaran Berhasil' : 'Struk Pembayaran'}</DialogTitle>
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
          <div className="flex flex-col gap-3 px-5 pb-5">
            {isNewSale && <SaleOutcome transaction={transaction} />}
            <ReceiptPaper transaction={transaction} store={store} />
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={triggerThermalPrint}>
            <PrinterIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Cetak Struk</span>
          </Button>
          <Button ref={closeButtonRef} type="button" onClick={onClose}>
            {isNewSale && <PlusIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />}
            <span>{isNewSale ? 'Transaksi Baru' : 'Selesai'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
