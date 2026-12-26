import type { AiAgentRunStatus, BusinessType, WorkspaceStatus } from '@/shared/enums'

export type AdminPlatformSummary = {
  users: {
    activeCount: number
    deletedCount: number
  }
  workspaces: {
    totalActiveCount: number
    suspendedCount: number
    byBusinessType: Record<string, number>
  }
  operations: {
    activeProductsCount: number
    posTransactionsCount: number
    posVoidedCount: number
    importsRealCount: number
    importsSyntheticCount: number
    totalR2Bytes: number
  }
  ai: {
    totalRunsCount: number
    totalInputTokens: number
    totalOutputTokens: number
    runsByStatus: Record<string, number>
    proposalsByStatus: Record<string, number>
  }
  generatedAt: string
}

export type AdminWorkspaceItem = {
  id: string
  name: string
  slug: string
  ownerId: string
  ownerEmail: string
  businessType: BusinessType
  businessTypeLabel: string | null
  status: WorkspaceStatus
  suspendedReason: string | null
  productsCount: number
  transactionsCount: number
  voidedTransactionsCount: number
  stuckIndicators: {
    emptyCatalogOverThreeDays: boolean
    highVoidRatio: boolean
  }
  createdAt: string
}

export type AdminWorkspaceDetail = AdminWorkspaceItem & {
  timezone: string
  currency: string
  membersCount: number
  aiPolicy: {
    proactiveScanEnabled: boolean
    killSwitchActive: boolean
    killSwitchReason: string | null
    scanIntervalHours: number
    lastProactiveScanAt: string | null
  } | null
  productNamesSample: string[]
  recentImports: Array<{
    id: string
    importType: string
    originalFilename: string
    status: string
    isSynthetic: boolean
    fileSizeBytes: number
    createdAt: string
  }>
  recentAiRuns: Array<{
    id: string
    triggerType: string
    status: AiAgentRunStatus
    modelId: string | null
    inputTokens: number
    outputTokens: number
    errorCode: string | null
    createdAt: string
  }>
}

export type UpdateAdminWorkspaceStatusPayload = {
  status: WorkspaceStatus
  suspendedReason?: string | null
}
