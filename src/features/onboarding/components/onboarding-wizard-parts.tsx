'use client'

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

export function WizardFooter({
  stepIndex,
  totalSteps,
  workspaceCreated,
  hasEnteredData,
  isSubmitting,
  hasRetryIssue,
  onBack,
  onSkip,
  onNext,
  onSubmit
}: {
  stepIndex: number
  totalSteps: number
  workspaceCreated: boolean
  hasEnteredData: boolean
  isSubmitting: boolean
  hasRetryIssue: boolean
  onBack: () => void
  onSkip: () => void
  onNext: () => void
  onSubmit: () => void
}) {
  const isFirst = stepIndex === 0
  const isLast = stepIndex === totalSteps - 1
  const canBack = stepIndex > 0 && !(workspaceCreated && stepIndex === 1)

  if (isFirst) {
    return (
      <Button
        type="submit"
        form="onboarding-identity-form"
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        Lanjutkan
      </Button>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={onBack}
        disabled={!canBack || isSubmitting}
      >
        Kembali
      </Button>
      <div className="flex items-center gap-2">
        {stepIndex === 1 && !hasEnteredData && (
          <Button type="button" variant="ghost" size="lg" onClick={onSkip} disabled={isSubmitting}>
            Lewati, isi nanti
          </Button>
        )}
        {isLast ? (
          <Button type="button" size="lg" onClick={onSubmit} disabled={isSubmitting}>
            {isSubmitting
              ? 'Menyimpan toko…'
              : hasRetryIssue
                ? 'Coba lagi'
                : workspaceCreated
                  ? 'Lengkapi & buka'
                  : 'Buat toko & buka dashboard'}
          </Button>
        ) : (
          <Button type="button" size="lg" onClick={onNext} disabled={isSubmitting}>
            Lanjutkan
          </Button>
        )}
      </div>
    </div>
  )
}

export function ExitOnboardingDialog({
  open,
  onOpenChange,
  onConfirmExit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirmExit: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Keluar dari penyiapan?</AlertDialogTitle>
          <AlertDialogDescription>
            Draf toko yang sudah kamu isi akan dihapus jika kamu keluar sekarang.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Lanjut mengisi</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirmExit}>
            Keluar & hapus draf
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
