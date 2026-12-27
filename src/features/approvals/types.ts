import type {
  AiActionType,
  AiAgentRunStatus,
  AiAgentTriggerType,
  AiInsightSeverity,
  AiInsightType,
  AiProposalStatus,
  AiReportPeriod,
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

export type InsightItem = {
  id: string
  reportPeriod: AiReportPeriod
  insightType: AiInsightType
  healthStatus: BusinessHealthStatus
  severity: AiInsightSeverity
  title: string
  summaryText: string
  metrics: Record<string, unknown>
  acknowledgedAt: string | null
  createdAt: string
}

export type ProposalItem = {
  id: string
  riskTier: number
  actionType: AiActionType
  status: AiProposalStatus
  title: string
  rationaleSummary: string
  maskedEvidenceRefs: string[]
  estimatedImpactIdr: number
  proposedPayload: Record<string, unknown>
  customerName: string | null
  decisionReason?: ProposalDecisionReason | null
  decisionNote: string | null
  decidedBy: string | null
  decidedAt: string | null
  escalatedBy?: string | null
  escalatedAt?: string | null
  escalatedNote?: string | null
  evidence?: ProposalEvidence | null
  expiresAt: string | null
  executedAt: string | null
  executedEntityType?: string | null
  createdAt: string
}

export type AgentRunItem = {
  id: string
  triggerType: AiAgentTriggerType
  status: AiAgentRunStatus
  errorCode: string | null
  startedAt: string
  completedAt: string | null
}

export type MessageSimulationItem = {
  id: string
  proposalId: string
  customerName: string | null
  whatsappUrl: string | null
  channel: MessageSimulationChannel
  renderedMessage: string
  status: MessageSimulationStatus
  createdAt: string
}

export type DecideProposalPayload = {
  proposalId: string
  decision: 'approve' | 'reject' | 'escalate'
  decisionReason?: ProposalDecisionReason
  decisionNote?: string
  modifiedPayload?: Record<string, unknown>
}

export type ProposalOutcomeItem = {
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

export type CollaborationReport = {
  totalDecided: number
  approvedPercent: number
  modifiedPercent: number
  rejectedPercent: number
  medianDecisionMinutes: number | null
  topRejectReasons: Array<{ reason: ProposalDecisionReason; label: string; count: number }>
  learnedAdjustmentsCount: number
  autoRestockStreak: number
  autoRestockOfferEligible: boolean
  outcomes: ProposalOutcomeItem[]
}

export type ScanSummaryResult = {
  run: AgentRunItem
  insightsCreated: number
  proposalsCreated: number
  approvalsCreated: number
  autoSnoozed: boolean
  latestInsight: InsightItem | null
}
