import 'server-only'
import type { LlmGenerateTextInput, LlmGenerateTextOutput } from '@/server/llm/types'
import type {
  AiActionType,
  AiAgentRunStatus,
  AiAgentTriggerType,
  AiInsightSeverity,
  AiInsightType,
  AiProposalStatus,
  AiReportPeriod,
  AiTargetEntityType,
  BusinessHealthStatus,
  MessageSimulationChannel,
  MessageSimulationStatus,
  ProposalDecisionReason
} from '@/shared/enums'

export type ProposalEvidence = {
  source: 'rule' | 'model'
  confidence: 'high' | 'medium' | 'low'
  dataDays: number
  metrics: Array<{ label: string; value: string }>
  adjustedFromEdits?: number
}

export type InsightDto = {
  id: string
  workspaceId: string
  runId: string
  reportPeriod: AiReportPeriod
  insightType: AiInsightType
  healthStatus: BusinessHealthStatus
  severity: AiInsightSeverity
  title: string
  summaryText: string
  metrics: Record<string, unknown>
  productId: string | null
  validUntil: string | null
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  createdAt: string
}

export type ProposalDto = {
  id: string
  workspaceId: string
  runId: string
  riskTier: number
  actionType: AiActionType
  status: AiProposalStatus
  dedupeKey: string
  title: string
  rationaleSummary: string
  maskedEvidenceRefs: string[]
  estimatedImpactIdr: number
  proposedPayload: Record<string, unknown>
  approvedPayload: Record<string, unknown> | null
  targetEntityType: AiTargetEntityType | null
  targetEntityId: string | null
  expectedTargetVersion: number | null
  expiresAt: string | null
  decidedBy: string | null
  decidedAt: string | null
  decisionReason: ProposalDecisionReason | null
  decisionNote: string | null
  escalatedBy: string | null
  escalatedAt: string | null
  escalatedNote: string | null
  evidence: ProposalEvidence | null
  executedAt: string | null
  executedEntityType: string | null
  executedEntityId: string | null
  idempotencyKey: string | null
  customerName: string | null
  createdAt: string
}

export type AgentRunDto = {
  id: string
  workspaceId: string
  triggerType: AiAgentTriggerType
  triggeredBy: string | null
  status: AiAgentRunStatus
  modelId: string | null
  inputTokens: number
  outputTokens: number
  maskedContextDigest: string | null
  errorCode: string | null
  startedAt: string
  completedAt: string | null
  createdAt: string
}

export type MessageSimulationDto = {
  id: string
  workspaceId: string
  proposalId: string
  customerId: string | null
  customerName: string | null
  whatsappUrl: string | null
  channel: MessageSimulationChannel
  renderedMessage: string
  status: MessageSimulationStatus
  simulatedAt: string | null
  createdAt: string
}

export type ListInsightsQuery = {
  reportPeriod?: AiReportPeriod
  insightType?: AiInsightType
  unacknowledgedOnly?: boolean
  cursor?: string
  limit?: number
}

export type ListProposalsQuery = {
  riskTier?: number
  status?: AiProposalStatus
  actionType?: AiActionType
  cursor?: string
  limit?: number
}

export type ListRunsQuery = {
  status?: AiAgentRunStatus
  triggerType?: AiAgentTriggerType
  cursor?: string
  limit?: number
}

export type ListSimulationsQuery = {
  status?: MessageSimulationStatus
  proposalId?: string
  cursor?: string
  limit?: number
}

export type TriggerScanInput = {
  triggerType?: AiAgentTriggerType
  reportPeriod?: AiReportPeriod
  force?: boolean
  background?: boolean
}

export type DecideProposalInput = {
  decision: 'approve' | 'reject' | 'escalate'
  modifiedPayload?: Record<string, unknown>
  decisionReason?: ProposalDecisionReason
  decisionNote?: string
  idempotencyKey?: string
}

export type ProposalOutcomeDto = {
  proposalId: string
  title: string
  actionType: AiActionType
  executedAt: string
  status: 'measured' | 'waiting'
  summary: string
  beforeValue: number | null
  afterValue: number | null
  unitLabel: string
  calendarNote: string | null
}

export type CollaborationReportDto = {
  totalDecided: number
  approvedPercent: number
  modifiedPercent: number
  rejectedPercent: number
  medianDecisionMinutes: number | null
  topRejectReasons: Array<{ reason: ProposalDecisionReason; label: string; count: number }>
  learnedAdjustmentsCount: number
  autoRestockStreak: number
  autoRestockOfferEligible: boolean
  outcomes: ProposalOutcomeDto[]
}

export type GeneratedInsightDraft = {
  id?: string
  insightType: AiInsightType
  healthStatus: BusinessHealthStatus
  severity: AiInsightSeverity
  title: string
  summaryText: string
  metrics: Record<string, unknown>
  productId?: string | null
}

export type GeneratedProposalDraft = {
  riskTier: 1 | 2
  actionType: AiActionType
  dedupeKey: string
  title: string
  rationaleSummary: string
  maskedEvidenceRefs: string[]
  estimatedImpactIdr: number
  proposedPayload: Record<string, unknown>
  targetEntityType?: AiTargetEntityType | null
  targetEntityId?: string | null
  expectedTargetVersion?: number | null
  autoRestock?: boolean
  evidence?: ProposalEvidence
}

export type ScanResultDto = {
  run: AgentRunDto
  insightsCreated: number
  proposalsCreated: number
  approvalsCreated: number
  proposalsSkippedDedupe: number
  autoSnoozed: boolean
  latestInsight: InsightDto | null
}

export type ScheduledCronResultDto = {
  cron: string
  expiredProposalsCount: number
  workspacesDueCount: number
  workspacesScannedCount: number
  workspacesSkippedCount: number
  workspacesFailedCount: number
  trashPurgedCount: number
}

export type HitlServiceDeps = {
  generateLlm?: (
    input: LlmGenerateTextInput,
    envOverrides?: Record<string, unknown>
  ) => Promise<LlmGenerateTextOutput>
}
