'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import {
  createInitialCheckpoint,
  detectBrowserTimezone,
  getOnboardingDraftKey,
  INITIAL_ONBOARDING_DRAFT,
  parseStoredOnboardingState,
  persistOnboardingState,
  shouldSkipOnboarding
} from '@/features/onboarding/hooks/onboarding-draft-helpers'
import { useOnboardingSubmit } from '@/features/onboarding/hooks/use-onboarding-submit'
import type { OnboardingCheckpoint, OnboardingDraft } from '@/features/onboarding/types'
import { safeStorage } from '@/lib/safe-storage'
import { createRandomUuid } from '@/shared/random-id'

function loadInitialOnboardingState(storageKey: string | null): {
  draft: OnboardingDraft
  checkpoint: OnboardingCheckpoint
} {
  if (storageKey) {
    const stored = parseStoredOnboardingState(safeStorage.get(storageKey) ?? '')
    if (stored) {
      return stored
    }
  }
  return {
    draft: { ...INITIAL_ONBOARDING_DRAFT, timezone: detectBrowserTimezone() },
    checkpoint: createInitialCheckpoint()
  }
}

function useOnboardingPersistence(
  storageKey: string | null,
  draft: OnboardingDraft,
  checkpoint: OnboardingCheckpoint,
  isSubmitting: boolean,
  onExternalSync: (next: { draft: OnboardingDraft; checkpoint: OnboardingCheckpoint }) => void
) {
  const stateRef = useRef({ draft, checkpoint })
  const syncRef = useRef(onExternalSync)
  useEffect(() => {
    stateRef.current = { draft, checkpoint }
  }, [checkpoint, draft])
  useEffect(() => {
    syncRef.current = onExternalSync
  }, [onExternalSync])

  useEffect(() => {
    if (!storageKey) return
    const flush = () => {
      persistOnboardingState(storageKey, stateRef.current.draft, stateRef.current.checkpoint)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key !== `nadi:${storageKey}` || !event.newValue) return
      const parsed = parseStoredOnboardingState(event.newValue)
      if (parsed) syncRef.current(parsed)
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('storage', onStorage)
    }
  }, [storageKey])

  useEffect(() => {
    if (!isSubmitting) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isSubmitting])
}

export function useOnboardingState(totalSteps: number) {
  const queryClient = useQueryClient()
  const cachedMe = queryClient.getQueryData<{ user?: { id?: string }; workspaces?: unknown[] }>([
    'auth',
    'me'
  ])
  const userId = cachedMe?.user?.id ?? null
  const storageKey = userId ? getOnboardingDraftKey(userId) : null
  const [initial] = useState(() => loadInitialOnboardingState(storageKey))
  const [skipOnboarding] = useState(() =>
    shouldSkipOnboarding(cachedMe?.workspaces?.length ?? 0, initial.checkpoint.createdWorkspaceId)
  )
  const [draft, setDraft] = useState<OnboardingDraft>(initial.draft)
  const [checkpoint, setCheckpoint] = useState<OnboardingCheckpoint>(initial.checkpoint)
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const [exitOpen, setExitOpen] = useState(false)

  function saveState(nextDraft: OnboardingDraft, nextCheckpoint: OnboardingCheckpoint) {
    if (storageKey) persistOnboardingState(storageKey, nextDraft, nextCheckpoint)
  }

  function updateCheckpoint(patch: Partial<OnboardingCheckpoint>) {
    setCheckpoint((prev) => {
      const next = { ...prev, ...patch }
      saveState(draft, next)
      return next
    })
  }

  const submit = useOnboardingSubmit({
    onCheckpoint: updateCheckpoint,
    onCompleteClear: () => {
      if (storageKey) safeStorage.remove(storageKey)
    }
  })

  function updateDraft(patch: Partial<OnboardingDraft>) {
    submit.clearIssue()
    const businessTypeChanged = Boolean(
      patch.businessType && patch.businessType !== draft.businessType
    )
    const labelChanged =
      patch.businessTypeLabel !== undefined &&
      draft.customStarterLabel !== undefined &&
      patch.businessTypeLabel.trim().toLowerCase() !== draft.customStarterLabel.trim().toLowerCase()
    const resetStarter = businessTypeChanged || labelChanged
    const nextDraft: OnboardingDraft = {
      ...draft,
      ...patch,
      ...(resetStarter
        ? {
            excludedStarterSkus: [],
            customStarterLabel: undefined,
            customStarterItems: undefined,
            customStarterSource: undefined
          }
        : {})
    }
    const nextCheckpoint: OnboardingCheckpoint = {
      ...checkpoint,
      ...(patch.importFile !== undefined
        ? {
            uploadedImportId: null,
            importIdempotencyKey: createRandomUuid(),
            importFileName: patch.importFile?.name ?? null,
            needsImportReupload: false
          }
        : {}),
      ...(patch.dataSetup && patch.dataSetup !== 'import_csv' ? { needsImportReupload: false } : {})
    }
    setDraft(nextDraft)
    setCheckpoint(nextCheckpoint)
    saveState(nextDraft, nextCheckpoint)
  }

  function moveStep(targetIndex: number) {
    const minStep = checkpoint.createdWorkspaceId ? 1 : 0
    const nextStep = Math.max(minStep, Math.min(totalSteps - 1, targetIndex))
    submit.clearIssue()
    setDirection(nextStep < checkpoint.stepIndex ? 'backward' : 'forward')
    const nextCheckpoint = { ...checkpoint, stepIndex: nextStep }
    setCheckpoint(nextCheckpoint)
    saveState(draft, nextCheckpoint)
  }

  useOnboardingPersistence(storageKey, draft, checkpoint, submit.isSubmitting, (synced) => {
    setDraft((prev) => ({
      ...synced.draft,
      importFile: prev.importFile,
      importPreview: prev.importPreview
    }))
    setCheckpoint(synced.checkpoint)
  })

  return {
    storageKey,
    skipOnboarding,
    draft,
    checkpoint,
    direction,
    exitOpen,
    setExitOpen,
    submit,
    updateDraft,
    moveStep
  }
}
