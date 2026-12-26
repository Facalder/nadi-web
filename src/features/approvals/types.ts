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
  MessageSimulationStatus
} from '@/shared/enums'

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
  decisionNote: string | null
  decidedBy: string | null
  decidedAt: string | null
  expiresAt: string | null
  executedAt: string | null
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
  decision: 'approve' | 'reject'
  decisionNote?: string
  modifiedPayload?: Record<string, unknown>
}

export type ScanSummaryResult = {
  run: AgentRunItem
  insightsCreated: number
  proposalsCreated: number
  approvalsCreated: number
  autoSnoozed: boolean
  latestInsight: InsightItem | null
}
