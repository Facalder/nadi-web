import 'server-only'
import type {
  AiAgentRunStatus,
  AiProposalStatus,
  BusinessType,
  WorkspaceStatus
} from '@/shared/enums'
import type { AdminStuckFilter } from '@/shared/platform-schemas'

export type AdminPlatformSummaryDto = {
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

export type AdminWorkspaceListItemDto = {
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

export type AdminWorkspaceDetailDto = AdminWorkspaceListItemDto & {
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

export type ListAdminWorkspacesQuery = {
  q?: string
  status?: WorkspaceStatus
  businessType?: BusinessType
  stuck?: AdminStuckFilter
  cursor?: string
  limit?: number
}

export type AdminSearchWorkspaceHitDto = {
  id: string
  name: string
  slug: string
  ownerEmail: string
  status: WorkspaceStatus
  businessType: BusinessType
  score: number
}

export type AdminSearchUserHitDto = {
  id: string
  name: string
  email: string
  role: string
  score: number
}

export type AdminSearchResultDto = {
  query: string
  workspaces: AdminSearchWorkspaceHitDto[]
  users: AdminSearchUserHitDto[]
}

export type UpdateWorkspaceStatusInput = {
  status: WorkspaceStatus
  suspendedReason?: string | null
  currentPassword?: string
}

export type UpdateWorkspaceStatusResultDto = {
  workspaceId: string
  previousStatus: WorkspaceStatus
  status: WorkspaceStatus
  suspendedReason: string | null
  updatedAt: string
}

export type RawSummaryCounts = {
  userRows: Array<{ deletedAt: Date | null; count: number }>
  wsRows: Array<{ status: WorkspaceStatus; businessType: BusinessType; count: number }>
  productsCount: number
  txRows: Array<{ status: string; count: number }>
  importRows: Array<{ isSynthetic: boolean; count: number; totalBytes: number }>
  runRows: Array<{
    status: AiAgentRunStatus
    count: number
    inputTokens: number
    outputTokens: number
  }>
  proposalRows: Array<{ status: AiProposalStatus; count: number }>
}
