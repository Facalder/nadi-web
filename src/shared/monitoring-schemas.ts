import { z } from 'zod'
import { AUDIT_EVENT_CATEGORIES, type AuditEventCategory, type UserRole } from './enums'
import type { SystemCronRunStatus, SystemErrorSource } from './platform-schemas'

export const INCIDENT_KINDS = [
  'store_no_menu',
  'store_high_void',
  'store_sales_stopped',
  'store_ai_failing',
  'store_import_failing',
  'system_cron_failed',
  'system_cron_gap',
  'system_api_errors',
  'system_client_errors',
  'system_email_failing',
  'system_ai_failing',
  'system_token_spike',
  'system_scan_backlog'
] as const
export type IncidentKind = (typeof INCIDENT_KINDS)[number]

export const INCIDENT_SCOPES = ['store', 'system'] as const
export type IncidentScope = (typeof INCIDENT_SCOPES)[number]

export const INCIDENT_SEVERITIES = ['info', 'warning', 'critical'] as const
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number]

export const INCIDENT_STATUSES = ['open', 'acknowledged', 'resolved'] as const
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number]

export const ANALYSIS_SOURCES = ['ai', 'rule'] as const
export type AnalysisSource = (typeof ANALYSIS_SOURCES)[number]

export const WATCH_TRIGGERS = ['cron', 'manual'] as const
export type WatchTrigger = (typeof WATCH_TRIGGERS)[number]

export const WATCH_RUN_STATUSES = ['running', 'completed', 'failed'] as const
export type WatchRunStatus = (typeof WATCH_RUN_STATUSES)[number]

export const WATCH_AI_STATUSES = ['not_needed', 'completed', 'paused', 'unavailable'] as const
export type WatchAiStatus = (typeof WATCH_AI_STATUSES)[number]

export const INCIDENT_VIEW_FILTERS = ['active', 'open', 'acknowledged', 'resolved'] as const
export type IncidentViewFilter = (typeof INCIDENT_VIEW_FILTERS)[number]

export const TREND_DAYS = [14, 30, 90] as const
export type TrendDays = (typeof TREND_DAYS)[number]

export const ADMIN_USER_FILTERS = ['all', 'active', 'blocked', 'unverified'] as const
export type AdminUserFilter = (typeof ADMIN_USER_FILTERS)[number]

export const listIncidentsQuerySchema = z.object({
  view: z.enum(INCIDENT_VIEW_FILTERS).default('active'),
  scope: z.enum(INCIDENT_SCOPES).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  workspaceId: z.uuid('ID toko tidak valid').optional(),
  cursor: z.string().min(1).max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional()
})
export type ListIncidentsQuery = z.infer<typeof listIncidentsQuerySchema>

export const incidentIdParamSchema = z.object({ incidentId: z.uuid('ID masalah tidak valid') })

export const acknowledgeFormSchema = z.object({
  note: z.string().trim().max(300, 'Catatan maksimal 300 karakter')
})
export const acknowledgeIncidentSchema = acknowledgeFormSchema.partial().strict()
export type AcknowledgeIncidentInput = z.infer<typeof acknowledgeIncidentSchema>

export const markIncidentsSeenSchema = z
  .object({ ids: z.array(z.uuid('ID masalah tidak valid')).min(1).max(50) })
  .strict()

export const trendsQuerySchema = z.object({
  days: z.coerce
    .number()
    .refine((value): value is TrendDays => TREND_DAYS.includes(value as TrendDays), {
      message: 'Rentang hari tidak tersedia'
    })
    .default(30)
})

export type IncidentMetrics = Record<string, number | string>

export type IncidentDto = {
  id: string
  kind: IncidentKind
  scope: IncidentScope
  severity: IncidentSeverity
  status: IncidentStatus
  title: string
  summary: string
  cause: string
  action: string
  analysisSource: AnalysisSource
  workspaceId: string | null
  workspaceName: string | null
  detectionCount: number
  openedAt: string
  lastDetectedAt: string
  acknowledgedAt: string | null
  acknowledgedByName: string | null
  acknowledgedNote: string | null
  resolvedAt: string | null
  seen: boolean
  emailedAt: string | null
}

export type WatchRunDto = {
  id: string
  trigger: WatchTrigger
  status: WatchRunStatus
  startedAt: string
  durationMs: number
  storesChecked: boolean
  openedCount: number
  resolvedCount: number
  activeCount: number
  emailsSentCount: number
  aiStatus: WatchAiStatus
  modelId: string | null
  errorCode: string | null
}

export type WatchSummaryDto = {
  text: string
  source: AnalysisSource
  generatedAt: string
}

export type MonitoringOverviewDto = {
  attention: Record<IncidentSeverity, number> & { acknowledged: number; unseen: number }
  incidents: IncidentDto[]
  summary: WatchSummaryDto
  watch: { lastRunAt: string | null; isLate: boolean }
  today: {
    storesSelling: number
    storesSellingLastWeek: number
    activeStores: number
    newStores7d: number
    newStoresPrevious7d: number
    newUsers7d: number
    newUsersPrevious7d: number
    aiFinished24h: number
    aiFailed24h: number
    errors24h: number
    errorsPrevious24h: number
  }
}

export type PlatformTrendDay = {
  date: string
  storesSelling: number
  newStores: number
  aiCompleted: number
  aiFailed: number
  tokens: number
  errors: number
}

export type FeatureAdoptionKey =
  | 'pos'
  | 'catalog'
  | 'promos'
  | 'imports'
  | 'purchase_orders'
  | 'assistant'

export type FeatureAdoptionItemDto = { key: FeatureAdoptionKey; stores: number; percent: number }

export type QuietMaintenanceWindowDto = {
  startHour: number
  endHour: number
  sharePercent: number
  totalTransactions: number
}

export type MonitoringTrendsDto = {
  days: TrendDays
  series: PlatformTrendDay[]
  journey: { registered: number; withMenu: number; withSale: number; sellingLast7Days: number }
  featureAdoption: { activeStores: number; items: FeatureAdoptionItemDto[] }
  aiResponses: {
    total: number
    approved: number
    modified: number
    rejected: number
    expired: number
  }
  quietMaintenanceWindow: QuietMaintenanceWindowDto | null
  generatedAt: string
}

export type SystemServiceStatus = 'ok' | 'degraded' | 'unconfigured' | 'late' | 'paused'

export type SystemServiceDto = {
  key: 'database' | 'cache' | 'schedule' | 'email' | 'assistant'
  status: SystemServiceStatus
  detail: string
}

export type SystemCronRunDto = {
  id: string
  cronExpression: string
  status: SystemCronRunStatus
  durationMs: number
  workspacesDueCount: number
  workspacesScannedCount: number
  workspacesFailedCount: number
  errorCode: string | null
  startedAt: string
}

export type SystemErrorGroupDto = {
  source: SystemErrorSource
  code: string
  statusCode: number
  routePattern: string
  occurrences: number
  lastOccurredAt: string
}

export type AiModelUsageDto = {
  modelId: string
  requests: number
  inputTokens: number
  outputTokens: number
}

export type MonitoringSystemDto = {
  services: SystemServiceDto[]
  cronRuns: SystemCronRunDto[]
  watchRuns: WatchRunDto[]
  errorGroups: SystemErrorGroupDto[]
  aiModels: AiModelUsageDto[]
  generatedAt: string
}

export type AdminAlertPulseDto = {
  unseenCount: number
  marker: string | null
}

export const listAdminUsersQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(ADMIN_USER_FILTERS).default('all'),
  cursor: z.string().min(1).max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional()
})
export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>

export const adminUserIdParamSchema = z.object({ userId: z.string().min(1).max(64) })

export const updateUserAccessSchema = z
  .object({
    action: z.enum(['block', 'unblock']),
    reason: z
      .string()
      .trim()
      .min(5, 'Tulis alasan minimal 5 karakter')
      .max(300, 'Alasan maksimal 300 karakter'),
    currentPassword: z.string().min(1, 'Masukkan kata sandi akunmu untuk melanjutkan').max(128)
  })
  .strict()
export type UpdateUserAccessInput = z.infer<typeof updateUserAccessSchema>

export type AdminUserDto = {
  id: string
  name: string
  email: string
  role: UserRole
  emailVerified: boolean
  blocked: boolean
  blockReason: string | null
  ownedStoresCount: number
  joinedStoresCount: number
  lastActiveAt: string | null
  createdAt: string
}

export const listAdminAuditQuerySchema = z.object({
  category: z.enum(AUDIT_EVENT_CATEGORIES).optional(),
  cursor: z.string().min(1).max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional()
})
export type ListAdminAuditQuery = z.infer<typeof listAdminAuditQuerySchema>

export type AdminAuditDto = {
  id: string
  eventCategory: AuditEventCategory
  action: string
  entityType: string
  executionStatus: string
  actorName: string | null
  actorRole: string | null
  workspaceName: string | null
  occurredAt: string
}
