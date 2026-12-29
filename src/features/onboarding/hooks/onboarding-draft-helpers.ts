import { getOnboardingDraftKey } from '@/features/onboarding/hooks/use-onboarding-submit'
import type { OnboardingCheckpoint, OnboardingDraft } from '@/features/onboarding/types'
import { safeStorage } from '@/lib/safe-storage'
import { onboardingDraftSchema } from '@/shared/auth-schemas'
import { createRandomUuid } from '@/shared/random-id'
import { STARTER_PRODUCT_TEMPLATES, type StarterProductTemplate } from '@/shared/starter-templates'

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
    workspaceIdempotencyKey: createRandomUuid(),
    createdWorkspaceId: null,
    insertedQuickIds: [],
    uploadedImportId: null,
    importIdempotencyKey: createRandomUuid(),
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
        customStarterLabel: data.customStarterLabel,
        customStarterItems: data.customStarterItems,
        customStarterSource: data.customStarterSource,
        quickProducts: data.quickProducts
      },
      checkpoint: {
        stepIndex: data.stepIndex ?? 0,
        workspaceIdempotencyKey: data.workspaceIdempotencyKey ?? createRandomUuid(),
        createdWorkspaceId: data.createdWorkspaceId ?? null,
        insertedQuickIds: data.insertedQuickIds ?? [],
        uploadedImportId: data.uploadedImportId ?? null,
        importIdempotencyKey: data.importIdempotencyKey ?? createRandomUuid(),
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
      customStarterLabel: draft.customStarterLabel,
      customStarterItems: draft.customStarterItems,
      customStarterSource: draft.customStarterSource,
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

export function hasMatchingCustomStarter(draft: OnboardingDraft): boolean {
  const label = draft.businessTypeLabel.trim().toLowerCase()
  return Boolean(
    draft.businessType === 'other_fnb' &&
    label.length >= 2 &&
    draft.customStarterItems &&
    draft.customStarterItems.length > 0 &&
    draft.customStarterLabel?.trim().toLowerCase() === label
  )
}

export function resolveStarterItems(draft: OnboardingDraft): readonly StarterProductTemplate[] {
  if (hasMatchingCustomStarter(draft) && draft.customStarterItems) {
    return draft.customStarterItems
  }
  return STARTER_PRODUCT_TEMPLATES[draft.businessType]
}

export function isOnboardingDraftDirty(draft: OnboardingDraft): boolean {
  return (
    draft.workspaceName.trim().length > 0 ||
    draft.quickProducts.length > 0 ||
    draft.importPreview !== null ||
    draft.excludedStarterSkus.length > 0
  )
}
