import type { BusinessType, ImportStatus, ProductUnit } from '@/shared/enums'
import type { StarterSeedProduct } from '@/shared/starter-seed-schemas'

export type DataSetupMode = 'starter_pack' | 'manual_quick' | 'import_csv' | 'skip'

export type QuickProductItem = {
  id: string
  name: string
  price: number
  stock: number
  unit: ProductUnit
}

export type ImportPreviewRow = {
  name: string
  price: string
  stock: string
}

export type ImportFilePreview = {
  fileName: string
  sizeBytes: number
  kind: 'csv' | 'xlsx'
  rowCount: number | null
  sampleRows: ImportPreviewRow[]
}

export type OnboardingDraft = {
  workspaceName: string
  businessType: BusinessType
  businessTypeLabel: string
  timezone: string
  dataSetup: DataSetupMode
  excludedStarterSkus: string[]
  customStarterLabel?: string
  customStarterItems?: StarterSeedProduct[]
  customStarterSource?: 'ai' | 'fallback'
  quickProducts: QuickProductItem[]
  importPreview: ImportFilePreview | null
  importFile: File | null
}

export type OnboardingCheckpoint = {
  stepIndex: number
  workspaceIdempotencyKey: string
  createdWorkspaceId: string | null
  insertedQuickIds: string[]
  uploadedImportId: string | null
  importIdempotencyKey: string
  importFileName: string | null
  needsImportReupload: boolean
}

export type CreateWorkspacePayload = {
  name: string
  businessType: BusinessType
  businessTypeLabel?: string
  timezone: string
}

export type CreateWorkspaceResponseDto = {
  workspace: {
    id: string
    name: string
    slug: string
    businessType: BusinessType
    timezone: string
  }
}

export type StarterSeedResultDto = {
  insertedCount: number
  skippedCount: number
}

export type ImportRowErrorDto = {
  row: number
  message: string
}

export type OnboardingImportDto = {
  id: string
  status: ImportStatus
  totalRows: number
  importedRows: number
  failedRows: number
  errors: ImportRowErrorDto[]
}
