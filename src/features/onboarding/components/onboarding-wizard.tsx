'use client'

import { useOnlineStatus } from '@/hooks/use-online-status'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { WarningIcon } from '@phosphor-icons/react'
import { toast } from '@/lib/toast'
import { OnboardingShell } from '@/components/layout/onboarding-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { LoadingGate, useAuthMeQuery } from '@/features/auth'
import { DataSetupStep } from '@/features/onboarding/components/onboarding-data-step'
import { SummaryStep } from '@/features/onboarding/components/onboarding-invites-summary'
import { IdentityStep } from '@/features/onboarding/components/onboarding-steps'
import {
  ExitOnboardingDialog,
  WizardFooter
} from '@/features/onboarding/components/onboarding-wizard-parts'
import { DeletedWorkspacesCard } from '@/features/settings'
import { isOnboardingDraftDirty } from '@/features/onboarding/hooks/onboarding-draft-helpers'
import { useOnboardingState } from '@/features/onboarding/hooks/use-onboarding-state'
import { safeStorage } from '@/lib/safe-storage'
import { buildDashboardEntryHref, DASHBOARD_SUBPATHS, ROUTES } from '@/shared/routes'

const STEPS = [
  {
    title: 'Beri nama toko kamu',
    description: 'Tenang, nama dan jenis usaha bisa diubah kapan saja.'
  },
  {
    title: 'Mau mulai isi menu dari mana?',
    description: 'Pilih cara paling gampang biar toko bisa langsung dicoba.'
  },
  {
    title: 'Toko siap digunakan',
    description: 'Periksa sebentar sebelum masuk ke dashboard.'
  }
] as const

function useStepScrollFocus(stepIndex: number) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const hasMountedRef = useRef(false)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
    headingRef.current?.focus({ preventScroll: true })
  }, [stepIndex])
  return headingRef
}

function WizardStepView({
  state,
  nameInputRef
}: {
  state: ReturnType<typeof useOnboardingState>
  nameInputRef: React.RefObject<HTMLInputElement | null>
}) {
  const { checkpoint, draft, submit } = state
  if (checkpoint.stepIndex === 0) {
    return (
      <IdentityStep
        draft={draft}
        inputRef={nameInputRef}
        onChange={state.updateDraft}
        onSubmit={() => state.moveStep(1)}
      />
    )
  }
  if (checkpoint.stepIndex === 1) {
    return (
      <DataSetupStep
        draft={draft}
        needsImportReupload={checkpoint.needsImportReupload}
        importFileName={checkpoint.importFileName}
        uploadedImportId={checkpoint.uploadedImportId}
        onChange={state.updateDraft}
      />
    )
  }
  return (
    <SummaryStep
      draft={draft}
      statusText={submit.statusText}
      issue={submit.submitIssue}
      isSubmitting={submit.isSubmitting}
      workspaceCreated={Boolean(checkpoint.createdWorkspaceId)}
      uploadedImportId={checkpoint.uploadedImportId}
      importFileName={checkpoint.importFileName}
      onEditStep={state.moveStep}
      onTryPos={() =>
        void submit.submitOnboarding(
          draft,
          checkpoint,
          buildDashboardEntryHref(DASHBOARD_SUBPATHS.POS)
        )
      }
    />
  )
}

export function OnboardingWizard() {
  const router = useRouter()
  const meQuery = useAuthMeQuery(true)
  const exitDestination =
    (meQuery.data?.workspaces.length ?? 0) > 0 ? ROUTES.DASHBOARD : ROUTES.HOME
  const nameInputRef = useRef<HTMLInputElement>(null)
  const isOnline = useOnlineStatus()
  const state = useOnboardingState(STEPS.length)
  const { checkpoint, draft, skipOnboarding, submit } = state
  const headingRef = useStepScrollFocus(checkpoint.stepIndex)
  const currentStep = STEPS[checkpoint.stepIndex]
  const hasEnteredData =
    (draft.dataSetup === 'manual_quick' && draft.quickProducts.length > 0) ||
    (draft.dataSetup === 'import_csv' &&
      (draft.importPreview !== null || Boolean(checkpoint.uploadedImportId)))

  useEffect(() => {
    if (skipOnboarding) router.replace(ROUTES.DASHBOARD)
  }, [router, skipOnboarding])

  function handleExitRequest() {
    if (checkpoint.createdWorkspaceId) {
      if (state.storageKey) safeStorage.remove(state.storageKey)
      toast.info('Toko sudah dibuat. Lengkapi menu kapan saja dari dashboard.')
      router.push(ROUTES.DASHBOARD)
      return
    }
    if (isOnboardingDraftDirty(draft)) {
      state.setExitOpen(true)
      return
    }
    router.push(exitDestination)
  }

  if (skipOnboarding) return <LoadingGate label="Membuka dashboard…" />

  return (
    <>
      <OnboardingShell
        step={checkpoint.stepIndex + 1}
        totalSteps={STEPS.length}
        progressLabel={currentStep.title}
        onExitRequest={handleExitRequest}
        footer={
          <WizardFooter
            stepIndex={checkpoint.stepIndex}
            totalSteps={STEPS.length}
            workspaceCreated={Boolean(checkpoint.createdWorkspaceId)}
            hasEnteredData={hasEnteredData}
            isSubmitting={submit.isSubmitting}
            hasRetryIssue={Boolean(submit.submitIssue)}
            onBack={() => state.moveStep(checkpoint.stepIndex - 1)}
            onSkip={() => {
              state.updateDraft({ dataSetup: 'skip' })
              state.moveStep(2)
            }}
            onNext={() => state.moveStep(checkpoint.stepIndex + 1)}
            onSubmit={() => void submit.submitOnboarding(draft, checkpoint, ROUTES.DASHBOARD)}
          />
        }
      >
        {!isOnline && (
          <Alert variant="warning" role="status">
            <WarningIcon aria-hidden="true" />
            <AlertTitle>Koneksi sedang offline</AlertTitle>
            <AlertDescription>
              Perubahan draf tetap tersimpan di perangkat ini. Sambungkan internet sebelum membuat
              toko.
            </AlertDescription>
          </Alert>
        )}
        <div
          key={checkpoint.stepIndex}
          data-step-direction={state.direction}
          className="onboarding-step-enter flex flex-col gap-8"
        >
          {checkpoint.stepIndex === 0 && (
            <DeletedWorkspacesCard onRestored={() => router.replace(ROUTES.DASHBOARD)} />
          )}
          <div className="flex flex-col gap-2.5 text-center">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="type-headline text-foreground outline-none"
            >
              {currentStep.title}
            </h1>
            <p className="type-body-sm text-muted-foreground">{currentStep.description}</p>
          </div>
          <WizardStepView state={state} nameInputRef={nameInputRef} />
          <p className="text-center text-[13px] text-muted-foreground">
            Draf tersimpan otomatis di perangkat ini.
          </p>
        </div>
      </OnboardingShell>
      <ExitOnboardingDialog
        open={state.exitOpen}
        onOpenChange={state.setExitOpen}
        onConfirmExit={() => {
          if (state.storageKey) safeStorage.remove(state.storageKey)
          state.setExitOpen(false)
          router.push(exitDestination)
        }}
      />
    </>
  )
}
