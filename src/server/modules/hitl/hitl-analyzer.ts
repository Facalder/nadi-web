import 'server-only'
import {
  AI_ACTION_TYPES,
  AI_INSIGHT_SEVERITIES,
  AI_INSIGHT_TYPES,
  AI_TARGET_ENTITY_TYPES,
  BUSINESS_HEALTH_STATUSES,
  type AiActionType,
  type AiInsightSeverity,
  type AiInsightType,
  type AiTargetEntityType,
  type BusinessHealthStatus
} from '@/shared/enums'
import { redactFreeTextPii } from './hitl-pii-redactor'
import type { aiActionProposals } from '@/server/db/schema'
import type {
  GeneratedInsightDraft,
  GeneratedProposalDraft,
  ProposalDto,
  ProposalEvidence
} from './hitl.types'

type ProposalRow = typeof aiActionProposals.$inferSelect

export function parseJsonObjectSafe(raw: string | null): Record<string, unknown> | null {
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

export function parseJsonArraySafe(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function parseEvidenceSafe(raw: string | null): ProposalEvidence | null {
  const obj = parseJsonObjectSafe(raw)
  if (!obj) return null
  if (
    (obj.source !== 'rule' && obj.source !== 'model') ||
    (obj.confidence !== 'high' && obj.confidence !== 'medium' && obj.confidence !== 'low') ||
    typeof obj.dataDays !== 'number'
  ) {
    return null
  }
  const metrics = Array.isArray(obj.metrics)
    ? obj.metrics.filter(
        (m): m is { label: string; value: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          typeof (m as { label?: unknown }).label === 'string' &&
          typeof (m as { value?: unknown }).value === 'string'
      )
    : []
  return {
    source: obj.source,
    confidence: obj.confidence,
    dataDays: obj.dataDays,
    metrics,
    ...(typeof obj.adjustedFromEdits === 'number'
      ? { adjustedFromEdits: obj.adjustedFromEdits }
      : {})
  }
}

export function mapProposalDto(row: ProposalRow): ProposalDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    runId: row.runId,
    riskTier: row.riskTier,
    actionType: row.actionType,
    status: row.status,
    dedupeKey: row.dedupeKey,
    title: row.title,
    rationaleSummary: row.rationaleSummary,
    maskedEvidenceRefs: parseJsonArraySafe(row.maskedEvidenceRefsJson),
    estimatedImpactIdr: row.estimatedImpactIdr,
    proposedPayload: parseJsonObjectSafe(row.proposedPayloadJson) ?? {},
    approvedPayload: parseJsonObjectSafe(row.approvedPayloadJson),
    targetEntityType: row.targetEntityType,
    targetEntityId: row.targetEntityId,
    expectedTargetVersion: row.expectedTargetVersion,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    decisionReason: row.decisionReason ?? null,
    decisionNote: row.decisionNote,
    escalatedBy: row.escalatedBy ?? null,
    escalatedAt: row.escalatedAt ? row.escalatedAt.toISOString() : null,
    escalatedNote: row.escalatedNote ?? null,
    evidence: parseEvidenceSafe(row.evidenceJson ?? null),
    executedAt: row.executedAt ? row.executedAt.toISOString() : null,
    executedEntityType: row.executedEntityType,
    executedEntityId: row.executedEntityId,
    idempotencyKey: row.idempotencyKey,
    customerName: null,
    createdAt: row.createdAt.toISOString()
  }
}

function isEnumValue<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) {
    return null
  }
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

function parseSingleInsight(entry: unknown): GeneratedInsightDraft | null {
  if (!entry || typeof entry !== 'object') {
    return null
  }
  const item = entry as Record<string, unknown>
  if (typeof item.title !== 'string' || typeof item.summaryText !== 'string') {
    return null
  }
  const insightType: AiInsightType = isEnumValue(AI_INSIGHT_TYPES, item.insightType)
    ? item.insightType
    : 'business_health_pulse'
  const healthStatus: BusinessHealthStatus = isEnumValue(
    BUSINESS_HEALTH_STATUSES,
    item.healthStatus
  )
    ? item.healthStatus
    : 'healthy'
  const severity: AiInsightSeverity = isEnumValue(AI_INSIGHT_SEVERITIES, item.severity)
    ? item.severity
    : 'info'
  return {
    insightType,
    healthStatus,
    severity,
    title: redactFreeTextPii(item.title).slice(0, 140),
    summaryText: redactFreeTextPii(item.summaryText).slice(0, 600),
    metrics:
      item.metrics && typeof item.metrics === 'object' && !Array.isArray(item.metrics)
        ? (item.metrics as Record<string, unknown>)
        : {},
    productId: typeof item.productId === 'string' ? item.productId : null
  }
}

function parseSingleProposal(entry: unknown): GeneratedProposalDraft | null {
  if (!entry || typeof entry !== 'object') {
    return null
  }
  const item = entry as Record<string, unknown>
  if (typeof item.rationaleSummary !== 'string' || !isEnumValue(AI_ACTION_TYPES, item.actionType)) {
    return null
  }
  const riskTier: 1 | 2 = item.riskTier === 2 ? 2 : 1
  const targetEntityType: AiTargetEntityType | null = isEnumValue(
    AI_TARGET_ENTITY_TYPES,
    item.targetEntityType
  )
    ? item.targetEntityType
    : null
  return {
    riskTier,
    actionType: item.actionType as AiActionType,
    dedupeKey: typeof item.dedupeKey === 'string' ? item.dedupeKey.slice(0, 120) : '',
    title: typeof item.title === 'string' ? redactFreeTextPii(item.title).slice(0, 140) : '',
    rationaleSummary: redactFreeTextPii(item.rationaleSummary).slice(0, 500),
    maskedEvidenceRefs: Array.isArray(item.maskedEvidenceRefs)
      ? item.maskedEvidenceRefs.filter((v): v is string => typeof v === 'string').slice(0, 10)
      : [],
    estimatedImpactIdr:
      typeof item.estimatedImpactIdr === 'number' && Number.isFinite(item.estimatedImpactIdr)
        ? Math.round(item.estimatedImpactIdr)
        : 0,
    proposedPayload:
      item.proposedPayload &&
      typeof item.proposedPayload === 'object' &&
      !Array.isArray(item.proposedPayload)
        ? (item.proposedPayload as Record<string, unknown>)
        : {},
    targetEntityType,
    targetEntityId: typeof item.targetEntityId === 'string' ? item.targetEntityId : null,
    expectedTargetVersion:
      typeof item.expectedTargetVersion === 'number' ? item.expectedTargetVersion : null
  }
}

export function parseLlmScanOutput(rawText: string): {
  insights: GeneratedInsightDraft[]
  proposals: GeneratedProposalDraft[]
} | null {
  const obj = extractJsonObject(rawText)
  if (!obj) {
    return null
  }
  const rawInsights = Array.isArray(obj.insights) ? obj.insights.slice(0, 6) : []
  const rawProposals = Array.isArray(obj.proposals) ? obj.proposals.slice(0, 5) : []

  const insights = rawInsights
    .map(parseSingleInsight)
    .filter((item): item is GeneratedInsightDraft => item !== null)
  const proposals = rawProposals
    .map(parseSingleProposal)
    .filter((item): item is GeneratedProposalDraft => item !== null)

  return { insights, proposals }
}
