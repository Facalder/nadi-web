'use client'

import { Item } from '@/components/ui/item'
import { useState } from 'react'
import { MagnifyingGlassIcon, PrinterIcon, ProhibitIcon } from '@phosphor-icons/react'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { useDebouncedValue } from '@/hooks/use-table-state'
import { formatDateTimeId, formatIdr, PAYMENT_METHOD_LABELS } from '@/shared/format'
import { formatQueueNumber } from '@/shared/phone'
import { usePosRecentTransactionsQuery } from '../hooks/use-pos'
import type { PosTransactionResult } from '../types'
import { PosVoidDialog } from './pos-void-dialog'

const FULFILLMENT_LABELS: Record<PosTransactionResult['fulfillmentStatus'], string> = {
  queued: 'Antre dapur',
  preparing: 'Dibuat',
  ready: 'Siap',
  completed: 'Selesai',
  voided: 'Dibatalkan'
}

function PosHistoryRow({
  tx,
  canVoid,
  onViewReceipt,
  onRequestVoid
}: {
  tx: PosTransactionResult
  canVoid: boolean
  onViewReceipt: (tx: PosTransactionResult) => void
  onRequestVoid: (tx: PosTransactionResult) => void
}) {
  return (
    <Item
      variant="outline"
      render={<li />}
      className="flex-col flex-nowrap items-stretch gap-2 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="type-mono text-sm font-bold text-foreground">
            {formatQueueNumber(tx.queueNumber, tx.receiptNo)}
          </span>
          <span className="type-mono text-xs text-muted-foreground">{tx.receiptNo}</span>
        </div>
        <Badge variant={tx.status === 'voided' ? 'destructive' : 'secondary'}>
          {tx.status === 'voided' ? 'Dibatalkan' : FULFILLMENT_LABELS[tx.fulfillmentStatus]}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {tx.customerName ?? 'Pelanggan umum'}
          {tx.tableLabel ? ` · Meja ${tx.tableLabel}` : ''} ·{' '}
          {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
        </span>
        <span>{formatDateTimeId(tx.transactedAt)}</span>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="type-numeric text-sm font-semibold text-foreground">
          {formatIdr(tx.totalIdr)}
        </span>
        <div className="flex items-center gap-1.5">
          {canVoid && tx.status === 'completed' && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onRequestVoid(tx)}
              className="gap-1.5 text-destructive hover:text-destructive"
            >
              <ProhibitIcon aria-hidden="true" />
              <span>Batalkan</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onViewReceipt(tx)}
            className="gap-1.5"
          >
            <PrinterIcon aria-hidden="true" />
            <span>Struk</span>
          </Button>
        </div>
      </div>
    </Item>
  )
}

export function PosHistorySheet({
  open,
  onOpenChange,
  canVoid,
  voidPending,
  onViewReceipt,
  onVoid
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  canVoid: boolean
  voidPending: boolean
  onViewReceipt: (tx: PosTransactionResult) => void
  onVoid: (txId: string, reason: string, refundOutsideDrawer: boolean) => Promise<void>
}) {
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 250)
  const [voidTarget, setVoidTarget] = useState<PosTransactionResult | null>(null)
  const query = usePosRecentTransactionsQuery(debounced, open)
  const items = query.data?.items ?? []

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" size="lg">
          <SheetHeader>
            <SheetTitle>Riwayat Transaksi Kasir</SheetTitle>
            <SheetDescription>
              Cari nomor antrean, nomor struk, atau nama pemesan untuk cetak ulang atau batalkan.
            </SheetDescription>
          </SheetHeader>
          <SheetBody className="gap-3">
            <InputGroup>
              <InputGroupAddon align="inline-start">
                <MagnifyingGlassIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                name="pos-history-search"
                autoComplete="off"
                placeholder="Cari no. antrean, struk, atau nama pemesan…"
                aria-label="Cari riwayat transaksi"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </InputGroup>

            {query.isPending ? (
              <DataLoadingState rows={4} />
            ) : query.isError ? (
              <DataErrorState onRetry={() => void query.refetch()} />
            ) : items.length === 0 ? (
              <DataEmptyState
                title="Belum ada transaksi"
                description="Transaksi yang baru dicatat akan muncul langsung di sini."
              />
            ) : (
              <ul className="flex flex-col gap-2.5">
                {items.map((tx) => (
                  <PosHistoryRow
                    key={tx.id}
                    tx={tx}
                    canVoid={canVoid}
                    onViewReceipt={onViewReceipt}
                    onRequestVoid={setVoidTarget}
                  />
                ))}
              </ul>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
      <PosVoidDialog
        target={voidTarget}
        pending={voidPending}
        onClose={() => setVoidTarget(null)}
        onConfirm={onVoid}
      />
    </>
  )
}
