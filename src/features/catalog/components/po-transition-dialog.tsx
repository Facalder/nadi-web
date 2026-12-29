'use client'

import { useState } from 'react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { getPublicEnv } from '@/shared/env'
import { formatIdr } from '@/shared/format'
import type { PurchaseOrderEntry } from '../types'

export type PoTransitionTarget = {
  po: PurchaseOrderEntry
  action: 'receive' | 'cancel'
}

export function PoDeleteDialog({
  target,
  pending,
  onClose,
  onConfirm
}: {
  target: PurchaseOrderEntry | null
  pending: boolean
  onClose: () => void
  onConfirm: (poId: string) => void
}) {
  return (
    <ConfirmActionDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title="Pindahkan belanja stok ke Sampah?"
      description={`Catatan belanja draf ini dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`}
      confirmLabel="Pindahkan ke Sampah"
      destructive
      pending={pending}
      onConfirm={() => {
        if (target) onConfirm(target.id)
      }}
    />
  )
}

function PoReceiveDialog({
  po,
  pending,
  onClose,
  onConfirm
}: {
  po: PurchaseOrderEntry
  pending: boolean
  onClose: () => void
  onConfirm: (recordCashflow: boolean) => void
}) {
  const [recordCashflow, setRecordCashflow] = useState(true)
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Terima stok belanja ini?</AlertDialogTitle>
          <AlertDialogDescription>
            Stok akan bertambah sesuai catatan {po.poNumber} dari {po.supplierName}. Pastikan semua
            kiriman sudah tiba, karena penerimaan tidak bisa dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {po.totalIdr > 0 && (
          <Field orientation="horizontal" className="items-start gap-2.5 pt-1">
            <Checkbox
              id="po-record-cashflow"
              name="recordCashflow"
              checked={recordCashflow}
              onCheckedChange={(checked) => setRecordCashflow(Boolean(checked))}
              className="mt-0.5"
            />
            <div className="flex flex-col gap-0.5">
              <FieldLabel htmlFor="po-record-cashflow" className="cursor-pointer font-medium">
                Catat langsung sebagai pengeluaran ({formatIdr(po.totalIdr)})
              </FieldLabel>
              <FieldDescription>
                Masuk ke Uang Masuk & Keluar kategori Bahan Baku. Hapus centang jika bayar tempo.
              </FieldDescription>
            </div>
          </Field>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Kembali</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={() => onConfirm(recordCashflow)}>
            {pending ? 'Memproses…' : 'Terima Stok'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function PoTransitionDialog({
  target,
  pending,
  onClose,
  onConfirm
}: {
  target: PoTransitionTarget | null
  pending: boolean
  onClose: () => void
  onConfirm: (target: PoTransitionTarget, recordCashflow?: boolean) => void
}) {
  if (!target) return null
  if (target.action === 'receive') {
    return (
      <PoReceiveDialog
        key={target.po.id}
        po={target.po}
        pending={pending}
        onClose={onClose}
        onConfirm={(recordCashflow) => onConfirm(target, recordCashflow)}
      />
    )
  }
  const { po } = target
  return (
    <ConfirmActionDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Batalkan belanja stok ini?"
      description={`Belanja ${po.poNumber} ke ${po.supplierName} tidak bisa dikirim atau diterima lagi setelah dibatalkan.`}
      confirmLabel="Batalkan Belanja"
      cancelLabel="Kembali"
      destructive
      pending={pending}
      onConfirm={() => onConfirm(target)}
    />
  )
}
