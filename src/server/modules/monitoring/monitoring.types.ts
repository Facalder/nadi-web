import 'server-only'
import type { generateLlmText } from '@/server/llm/gateway'
import type {
  AnalysisSource,
  IncidentKind,
  IncidentMetrics,
  IncidentScope,
  IncidentSeverity,
  IncidentStatus,
  WatchAiStatus,
  WatchTrigger
} from '@/shared/monitoring-schemas'
import type { SystemCronRunStatus, SystemErrorSource } from '@/shared/platform-schemas'

export type MonitoringDeps = {
  generateLlm?: typeof generateLlmText
}

export type StoreRef = { workspaceId: string; workspaceName: string }

export type StoreSignals = {
  withoutMenu: Array<StoreRef & { createdAt: Date }>
  voids: Array<StoreRef & { total: number; voided: number }>
  salesStopped: Array<StoreRef & { lastSaleDate: string; sellingDays: number }>
  aiRuns: Array<
    StoreRef & {
      failed: number
      completed: number
      lastFailedAt: number | null
      lastCompletedAt: number | null
    }
  >
  imports: Array<StoreRef & { failed: number; committed: number }>
}

export type SystemSignals = {
  cronRuns: Array<{ status: SystemCronRunStatus; startedAt: Date; errorCode: string | null }>
  errors: Array<{
    source: SystemErrorSource
    code: string
    routePattern: string
    recentCount: number
    hourCount: number
  }>
  aiRuns: { completed: number; failed: number }
  backlog: { stores: number; oldestDueAt: number | null }
}

export type TokenSignals = { last24h: number; previous7d: number }

export type WatchSignals = {
  now: Date
  today: string
  maintenanceActive: boolean
  aiPaused: boolean
  stores: StoreSignals | null
  system: SystemSignals
  tokens: TokenSignals | null
}

export type IncidentDraft = {
  kind: IncidentKind
  scope: IncidentScope
  dedupKey: string
  severity: IncidentSeverity
  workspaceId: string | null
  workspaceName: string | null
  title: string
  summary: string
  cause: string
  action: string
  metrics: IncidentMetrics
}

export type IncidentRow = {
  id: string
  dedupKey: string
  kind: IncidentKind
  scope: IncidentScope
  severity: IncidentSeverity
  status: IncidentStatus
  workspaceId: string | null
  workspaceName: string | null
  title: string
  summary: string
  cause: string
  action: string
  metricsJson: string
  analysisSource: AnalysisSource
  analysisAttempts: number
  detectionCount: number
  openedAt: Date
  lastDetectedAt: Date
  acknowledgedAt: Date | null
  acknowledgedByName: string | null
  acknowledgedNote: string | null
  resolvedAt: Date | null
}

export type IncidentWithReceipt = IncidentRow & { seenAt: Date | null; emailedAt: Date | null }

export type IncidentSyncResult = { changedIds: string[]; opened: number; resolved: number }

export type IncidentAnalysis = { incidentId: string; cause: string; action: string }

export type AnalysisOutcome = {
  aiStatus: WatchAiStatus
  modelId: string | null
  inputTokens: number
  outputTokens: number
  summary: string | null
  analyses: IncidentAnalysis[]
  attemptedIds: string[]
}

export type AdminRecipient = { userId: string; name: string; email: string }

export type AlertCandidate = {
  incidentId: string
  severity: IncidentSeverity
  openedAt: Date
  seenAt: Date | null
  emailAttemptedAt: Date | null
  emailedAt: Date | null
  emailCount: number
}

export type WatchOptions = {
  trigger: WatchTrigger
  now?: Date
  deps?: MonitoringDeps
}

export type WatchOutcome = {
  runId: string | null
  opened: number
  resolved: number
  active: number
  emailsSent: number
  aiStatus: WatchAiStatus
}
