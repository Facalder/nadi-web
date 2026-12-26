'use client'

import { Card } from '@/components/ui/card'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowsClockwiseIcon, ShieldWarningIcon, WarningCircleIcon } from '@phosphor-icons/react'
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
import { Skeleton } from '@/components/ui/skeleton'
import { ROUTES } from '@/shared/routes'

const LOADING_MESSAGES = [
  'Memuat data…',
  'Mengambil data terbaru…',
  'Masih memuat, koneksi agak lambat…'
] as const

export function DataLoadingState({ rows = 4 }: { rows?: number }) {
  const [stage, setStage] = useState<0 | 1 | 2>(0)

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage(1), 1500)
    const t2 = window.setTimeout(() => setStage(2), 4000)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [])

  return (
    <Card
      role="status"
      aria-live="polite"
      className="relative flex flex-col gap-3 overflow-hidden p-5"
    >
      <span className="text-xs font-medium text-muted-foreground">{LOADING_MESSAGES[stage]}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton
          key={index}
          className="h-9 w-full rounded-lg"
          style={{ animationDelay: `${index * 90}ms` }}
        />
      ))}
    </Card>
  )
}

export function DataEmptyState({
  title,
  description,
  action
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <Empty className="rounded-2xl border border-border bg-card py-12">
      <EmptyHeader>
        <EmptyTitle className="text-lg">{title}</EmptyTitle>
        <EmptyDescription className="max-w-md text-[15px]">{description}</EmptyDescription>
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
          <Button type="button" variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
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
          <Button type="button" variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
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
    <Empty className="rounded-2xl border border-border bg-card py-12">
      <EmptyHeader>
        <ShieldWarningIcon
          weight="duotone"
          className="mx-auto mb-2 size-8 text-muted-foreground"
          aria-hidden="true"
        />
        <EmptyTitle className="text-lg">{title}</EmptyTitle>
        <EmptyDescription className="max-w-md text-[15px]">{description}</EmptyDescription>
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
          <AlertDialogDescription className="text-[15px] leading-relaxed">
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
