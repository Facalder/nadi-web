'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { triggerInitialScan } from '@/features/approvals'
import {
  useCommitProductImportMutation,
  useCreateQuickProductMutation,
  useCreateWorkspaceMutation,
  useSeedStarterMutation,
  useUploadProductImportMutation
} from '@/features/onboarding/hooks/use-onboarding'
import type {
  ImportRowErrorDto,
  OnboardingCheckpoint,
  OnboardingDraft,
  QuickProductItem
} from '@/features/onboarding/types'
import {
  hasMatchingCustomStarter,
  resolveStarterItems
} from '@/features/onboarding/hooks/onboarding-draft-helpers'
import { normalizeOperationalError } from '@/shared/api-error'
import type { StarterSeedProduct } from '@/shared/starter-seed-schemas'

export const ONBOARDING_DRAFT_PREFIX = 'onboarding_draft'

export function getOnboardingDraftKey(userId: string): string {
  return `${ONBOARDING_DRAFT_PREFIX}:${userId}`
}

export type OnboardingSubmitIssue = {
  title: string
  message: string
  rowErrors?: ImportRowErrorDto[]
  workspaceCreated: boolean
}

type DataSetupRunners = {
  seedStarter: (excludedSkus: string[], customItems?: StarterSeedProduct[]) => Promise<unknown>
  createQuickProduct: (item: QuickProductItem) => Promise<unknown>
  uploadImport: (
    file: File,
    idempotencyKey: string
  ) => Promise<{ id: string; status: string; errors: ImportRowErrorDto[] }>
  commitImport: (id: string) => Promise<unknown>
}

async function runOnboardingDataSetup(params: {
  draft: OnboardingDraft
  checkpoint: OnboardingCheckpoint
  runners: DataSetupRunners
  onCheckpoint: (patch: Partial<OnboardingCheckpoint>) => void
  onStatus: (text: string) => void
}): Promise<OnboardingSubmitIssue | null> {
  const { draft, checkpoint, runners, onCheckpoint, onStatus } = params
  if (draft.dataSetup === 'starter_pack') {
    const templates = resolveStarterItems(draft)
    const excludedSet = new Set(draft.excludedStarterSkus)
    const selectedCount = templates.filter((item) => !excludedSet.has(item.sku)).length
    if (selectedCount > 0) {
      const customItems = hasMatchingCustomStarter(draft) ? draft.customStarterItems : undefined
      onStatus(
        customItems
          ? 'Menambahkan rancangan menu ke katalog toko…'
          : 'Menambahkan contoh menu ke katalog toko…'
      )
      await runners.seedStarter(draft.excludedStarterSkus, customItems)
    }
    return null
  }
  if (draft.dataSetup === 'manual_quick') {
    const inserted = new Set(checkpoint.insertedQuickIds)
    const pending = draft.quickProducts.filter((item) => !inserted.has(item.id))
    if (pending.length > 0) onStatus(`Menambahkan ${pending.length} menu pertama…`)
    for (const item of pending) {
      await runners.createQuickProduct(item)
      inserted.add(item.id)
      onCheckpoint({ insertedQuickIds: Array.from(inserted) })
    }
    return null
  }
  if (draft.dataSetup === 'import_csv') {
    let importId = checkpoint.uploadedImportId
    if (!importId) {
      if (!draft.importFile) {
        return {
          title: 'Pilih ulang berkas daftar menu',
          message:
            'Halaman sebelumnya dimuat ulang. Pilih kembali berkas Excel/CSV atau ubah pilihan ke contoh menu.',
          workspaceCreated: true
        }
      }
      onStatus('Mengunggah dan memeriksa berkas daftar menu…')
      const uploaded = await runners.uploadImport(draft.importFile, checkpoint.importIdempotencyKey)
      if (uploaded.status === 'failed') {
        return {
          title: 'Sebagian baris berkas perlu diperbaiki',
          message:
            'Toko sudah berhasil dibuat, namun berkas daftar menu belum dapat dimasukkan otomatis.',
          rowErrors: uploaded.errors,
          workspaceCreated: true
        }
      }
      importId = uploaded.id
      onCheckpoint({
        uploadedImportId: importId,
        importFileName: draft.importFile.name,
        needsImportReupload: false
      })
    }
    onStatus('Memasukkan daftar menu ke katalog toko…')
    await runners.commitImport(importId)
  }
  return null
}

export function useOnboardingSubmit(params: {
  onCheckpoint: (patch: Partial<OnboardingCheckpoint>) => void
  onCompleteClear: () => void
}) {
  const router = useRouter()
  const [statusText, setStatusText] = useState<string | null>(null)
  const [submitIssue, setSubmitIssue] = useState<OnboardingSubmitIssue | null>(null)

  const createWorkspaceMutation = useCreateWorkspaceMutation()
  const seedStarterMutation = useSeedStarterMutation()
  const createQuickProductMutation = useCreateQuickProductMutation()
  const uploadImportMutation = useUploadProductImportMutation()
  const commitImportMutation = useCommitProductImportMutation()

  const isSubmitting =
    createWorkspaceMutation.isPending ||
    seedStarterMutation.isPending ||
    createQuickProductMutation.isPending ||
    uploadImportMutation.isPending ||
    commitImportMutation.isPending

  async function submitOnboarding(
    draft: OnboardingDraft,
    checkpoint: OnboardingCheckpoint,
    destination: string
  ) {
    setSubmitIssue(null)
    let workspaceId = checkpoint.createdWorkspaceId
    try {
      if (!workspaceId) {
        setStatusText('Membuat toko dan menyiapkan peran tim…')
        const created = await createWorkspaceMutation.mutateAsync({
          payload: {
            name: draft.workspaceName.trim(),
            businessType: draft.businessType,
            businessTypeLabel:
              draft.businessType === 'other_fnb' ? draft.businessTypeLabel.trim() : undefined,
            timezone: draft.timezone
          },
          idempotencyKey: checkpoint.workspaceIdempotencyKey
        })
        workspaceId = created.workspace.id
        params.onCheckpoint({ createdWorkspaceId: workspaceId })
      }
      const dataIssue = await runOnboardingDataSetup({
        draft,
        checkpoint: { ...checkpoint, createdWorkspaceId: workspaceId },
        runners: {
          seedStarter: (excludeSkus, customItems) =>
            seedStarterMutation.mutateAsync({ excludeSkus, customItems }),
          createQuickProduct: (item) => createQuickProductMutation.mutateAsync(item),
          uploadImport: (file, key) =>
            uploadImportMutation.mutateAsync({ file, idempotencyKey: key }),
          commitImport: (id) => commitImportMutation.mutateAsync(id)
        },
        onCheckpoint: params.onCheckpoint,
        onStatus: setStatusText
      })
      if (dataIssue) {
        setStatusText(null)
        setSubmitIssue(dataIssue)
        return
      }
      setStatusText('Asisten sedang membaca kondisi awal tokomu…')
      await triggerInitialScan().catch(() => undefined)
      params.onCompleteClear()
      setStatusText(null)
      router.replace(destination)
      router.refresh()
    } catch (error) {
      const normalized = normalizeOperationalError(error)
      setStatusText(null)
      setSubmitIssue({
        title: workspaceId ? 'Toko sudah dibuat, menu awal tertunda' : 'Gagal membuat toko',
        message: normalized.message,
        workspaceCreated: Boolean(workspaceId)
      })
    }
  }

  return {
    statusText,
    submitIssue,
    isSubmitting,
    clearIssue: () => setSubmitIssue(null),
    submitOnboarding
  }
}
