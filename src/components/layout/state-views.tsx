'use client'

import Link from 'next/link'
import { DataLoadingState } from '@/components/layout/data-loading-state'
import type { ReactNode } from 'react'
import {
  ArrowsClockwiseIcon,
  ShieldWarningIcon,
  TrayIcon,
  WarningCircleIcon
} from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

export { DataLoadingState }

export function DataEmptyState({
  title,
  description,
  action,
  className
}: {
  title: string
  description: string
  action?: ReactNode
  className?: string
}) {
  return (
    <Empty className={cn('py-12', className)}>
      <EmptyHeader>
        <TrayIcon weight="duotone" className="mx-auto mb-2 size-8" aria-hidden="true" />
        <EmptyTitle className="text-lg">{title}</EmptyTitle>
        <EmptyDescription className="max-w-md text-sm">{description}</EmptyDescription>
      </EmptyHeader>
      {action}
    </Empty>
  )
}

export function DataErrorState({
  message = 'Data belum bisa dimuat. Periksa koneksi lalu coba lagi.',
  onRetry
}: {
  message?: string
  onRetry?: () => void
}) {
  return (
    <Alert variant="destructive" role="alert">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Gagal memuat data</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button type="button" variant="outline" onClick={onRetry} className="gap-1.5">
            <ArrowsClockwiseIcon aria-hidden="true" />
            <span>Coba lagi</span>
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}

export function StaleDataNotice({
  message = 'Yang tampil adalah data terakhir yang berhasil dimuat.',
  onRetry
}: {
  message?: string
  onRetry?: () => void
}) {
  return (
    <Alert variant="warning" role="status" className="shrink-0">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Data belum diperbarui</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button type="button" variant="outline" onClick={onRetry} className="gap-1.5">
            <ArrowsClockwiseIcon aria-hidden="true" />
            <span>Coba lagi</span>
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}

export function AccessDeniedState({
  title = 'Akses terbatas',
  description = 'Jabatan akunmu belum memiliki izin untuk membuka halaman ini. Hubungi pemilik toko jika kamu membutuhkan akses.'
}: {
  title?: string
  description?: string
}) {
  return (
    <Empty className="py-12">
      <EmptyHeader>
        <ShieldWarningIcon weight="duotone" className="mx-auto mb-2 size-8" aria-hidden="true" />
        <EmptyTitle className="text-lg">{title}</EmptyTitle>
        <EmptyDescription className="max-w-md text-sm">{description}</EmptyDescription>
      </EmptyHeader>
      <Button variant="outline" nativeButton={false} render={<Link href={ROUTES.DASHBOARD} />}>
        Kembali ke Beranda
      </Button>
    </Empty>
  )
}

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  destructive = false,
  pending = false,
  onConfirm
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  pending?: boolean
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-relaxed">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            variant={destructive ? 'destructive' : 'default'}
            onClick={(event) => {
              event.preventDefault()
              onConfirm()
            }}
          >
            {pending ? 'Memproses…' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
