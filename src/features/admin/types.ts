import type { AiAgentRunStatus, BusinessType, WorkspaceStatus } from '@/shared/enums'
import type {
  BroadcastContentInput,
  BroadcastDto,
  BroadcastKind,
  BroadcastOverviewDto,
  CreateBroadcastInput
} from '@/shared/broadcast-schemas'
import type {
  AdminPlatformControlsDto,
  AdminStuckFilter,
  UpdatePlatformControlsInput
} from '@/shared/platform-schemas'

export type {
  AdminAlertPulseDto,
  AdminAuditDto,
  AdminUserDto,
  AdminUserFilter,
  IncidentDto,
  IncidentScope,
  IncidentSeverity,
  IncidentViewFilter,
  ListAdminAuditQuery,
  ListAdminUsersQuery,
  ListIncidentsQuery,
  MonitoringOverviewDto,
  MonitoringSystemDto,
  MonitoringTrendsDto,
  TrendDays,
  UpdateUserAccessInput
} from '@/shared/monitoring-schemas'
export type { AdminPlatformControlsDto, AdminStuckFilter, UpdatePlatformControlsInput }
export type {
  BroadcastContentInput,
  BroadcastDto,
  BroadcastKind,
  BroadcastOverviewDto,
  CreateBroadcastInput
}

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
  currentPassword?: string
}

export type WatchOutcome = {
  runId: string | null
  opened: number
  resolved: number
  active: number
}
