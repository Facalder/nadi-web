import { getOnboardingDraftKey } from '@/features/onboarding/hooks/use-onboarding-submit'
import type { OnboardingCheckpoint, OnboardingDraft } from '@/features/onboarding/types'
import { safeStorage } from '@/lib/safe-storage'
import { onboardingDraftSchema } from '@/shared/auth-schemas'

export { getOnboardingDraftKey }

const SUPPORTED_TIMEZONES = new Set(['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'])

export function detectBrowserTimezone(): string {
  if (typeof window === 'undefined') return 'Asia/Jakarta'
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
  return SUPPORTED_TIMEZONES.has(detected) ? detected : 'Asia/Jakarta'
}

export const INITIAL_ONBOARDING_DRAFT: OnboardingDraft = {
  workspaceName: '',
  businessType: 'coffee_shop',
  businessTypeLabel: '',
  timezone: 'Asia/Jakarta',
  dataSetup: 'starter_pack',
  excludedStarterSkus: [],
  quickProducts: [],
  importPreview: null,
  importFile: null
}

export function createInitialCheckpoint(): OnboardingCheckpoint {
  return {
    stepIndex: 0,
    workspaceIdempotencyKey: crypto.randomUUID(),
    createdWorkspaceId: null,
    insertedQuickIds: [],
    uploadedImportId: null,
    importIdempotencyKey: crypto.randomUUID(),
    importFileName: null,
    needsImportReupload: false
  }
}

export function parseStoredOnboardingState(
  raw: string
): { draft: OnboardingDraft; checkpoint: OnboardingCheckpoint } | null {
  if (!raw) return null
  try {
    const result = onboardingDraftSchema.safeParse(JSON.parse(raw) as unknown)
    if (!result.success) return null
    const data = result.data
    const needsImportReupload = data.dataSetup === 'import_csv' && !data.uploadedImportId
    return {
      draft: {
        ...INITIAL_ONBOARDING_DRAFT,
        workspaceName: data.workspaceName,
        businessType: data.businessType,
        businessTypeLabel: data.businessTypeLabel ?? '',
        timezone: data.timezone,
        dataSetup: data.dataSetup,
        excludedStarterSkus: data.excludedStarterSkus,
        quickProducts: data.quickProducts
      },
      checkpoint: {
        stepIndex: data.stepIndex ?? 0,
        workspaceIdempotencyKey: data.workspaceIdempotencyKey ?? crypto.randomUUID(),
        createdWorkspaceId: data.createdWorkspaceId ?? null,
        insertedQuickIds: data.insertedQuickIds ?? [],
        uploadedImportId: data.uploadedImportId ?? null,
        importIdempotencyKey: data.importIdempotencyKey ?? crypto.randomUUID(),
        importFileName: data.importFileName ?? null,
        needsImportReupload: data.needsImportReupload ?? needsImportReupload
      }
    }
  } catch {
    return null
  }
}

export function persistOnboardingState(
  storageKey: string,
  draft: OnboardingDraft,
  checkpoint: OnboardingCheckpoint
): void {
  safeStorage.set(
    storageKey,
    JSON.stringify({
      workspaceName: draft.workspaceName,
      businessType: draft.businessType,
      businessTypeLabel: draft.businessTypeLabel,
      timezone: draft.timezone,
      dataSetup: draft.dataSetup,
      excludedStarterSkus: draft.excludedStarterSkus,
      quickProducts: draft.quickProducts,
      stepIndex: checkpoint.stepIndex,
      workspaceIdempotencyKey: checkpoint.workspaceIdempotencyKey,
      createdWorkspaceId: checkpoint.createdWorkspaceId,
      insertedQuickIds: checkpoint.insertedQuickIds,
      uploadedImportId: checkpoint.uploadedImportId,
      importIdempotencyKey: checkpoint.importIdempotencyKey,
      importFileName: draft.importFile?.name ?? checkpoint.importFileName,
      needsImportReupload:
        draft.dataSetup === 'import_csv' && !draft.importFile && !checkpoint.uploadedImportId
    })
  )
}

export function shouldSkipOnboarding(
  workspaceCount: number,
  createdWorkspaceId: string | null
): boolean {
  return workspaceCount > 0 && !createdWorkspaceId
}

export function isOnboardingDraftDirty(draft: OnboardingDraft): boolean {
  return (
    draft.workspaceName.trim().length > 0 ||
    draft.quickProducts.length > 0 ||
    draft.importPreview !== null ||
    draft.excludedStarterSkus.length > 0
  )
}
