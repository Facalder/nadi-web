'use client'

import { Item } from '@/components/ui/item'
import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { MagnifyingGlassIcon, PrinterIcon, ProhibitIcon } from '@phosphor-icons/react'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { useDebouncedValue } from '@/hooks/use-table-state'
import { getFirstFieldError } from '@/lib/form-helpers'
import { formatDateTimeId, formatIdr, PAYMENT_METHOD_LABELS } from '@/shared/format'
import { voidTransactionFormSchema } from '@/shared/ops-schemas'
import { formatQueueNumber } from '@/shared/phone'
import { usePosRecentTransactionsQuery } from '../hooks/use-pos'
import type { PosTransactionResult } from '../types'

const FULFILLMENT_LABELS: Record<PosTransactionResult['fulfillmentStatus'], string> = {
  queued: 'Antre dapur',
  preparing: 'Dibuat',
  ready: 'Siap',
  completed: 'Selesai',
  voided: 'Dibatalkan'
}

function PosVoidDialog({
  target,
  pending,
  onClose,
  onConfirm
}: {
  target: PosTransactionResult | null
  pending: boolean
  onClose: () => void
  onConfirm: (txId: string, reason: string) => Promise<void>
}) {
  const form = useForm({
    defaultValues: { reason: '' },
    validators: { onChange: voidTransactionFormSchema, onSubmit: voidTransactionFormSchema },
    onSubmit: async ({ value }) => {
      if (!target) return
      await onConfirm(target.id, value.reason.trim())
      form.reset()
      onClose()
    }
  })

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next) {
          form.reset()
          onClose()
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Batalkan {target ? formatQueueNumber(target.queueNumber, target.receiptNo) : ''}?
          </DialogTitle>
          <DialogDescription>
            Stok akan dikembalikan otomatis dan layar dapur akan menerima tanda dibatalkan.
          </DialogDescription>
        </DialogHeader>
        <form
          method="POST"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <div className="px-5 pb-5">
            <form.Field name="reason">
              {(field) => {
                const err = getFirstFieldError(
                  field.state.meta.errors,
                  field.state.meta.isBlurred || form.state.submissionAttempts > 0
                )
                return (
                  <Field data-invalid={Boolean(err)}>
                    <FieldLabel htmlFor="pos-void-reason">Alasan pembatalan</FieldLabel>
                    <Input
                      id="pos-void-reason"
                      name="reason"
                      autoComplete="off"
                      placeholder="Contoh: Pembeli salah pesan menu…"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                    {err && <FieldError>{err}</FieldError>}
                  </Field>
                )
              }}
            </form.Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? 'Membatalkan…' : 'Batalkan Transaksi'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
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
      className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5 flex-nowrap items-stretch"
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
  onVoid: (txId: string, reason: string) => Promise<void>
}) {
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 250)
  const [voidTarget, setVoidTarget] = useState<PosTransactionResult | null>(null)
  const query = usePosRecentTransactionsQuery(debounced, open)
  const items = query.data?.items ?? []

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="border-b border-border">
            <SheetTitle>Riwayat Transaksi Kasir</SheetTitle>
            <SheetDescription>
              Cari nomor antrean, nomor struk, atau nama pemesan untuk cetak ulang atau batalkan.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-3 p-5">
            <div className="relative">
              <MagnifyingGlassIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                name="pos-history-search"
                autoComplete="off"
                placeholder="Cari no. antrean, struk, atau nama pemesan…"
                aria-label="Cari riwayat transaksi"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>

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
          </div>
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
