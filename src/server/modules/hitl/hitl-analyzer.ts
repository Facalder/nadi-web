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
import { redactFreeTextPii, type MaskedScanContext } from './hitl-pii-redactor'
import type { aiActionProposals } from '@/server/db/schema'
import { formatIdr } from '@/shared/format'
import type { GeneratedInsightDraft, GeneratedProposalDraft, ProposalDto } from './hitl.types'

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
    decisionNote: row.decisionNote,
    executedAt: row.executedAt ? row.executedAt.toISOString() : null,
    executedEntityType: row.executedEntityType,
    executedEntityId: row.executedEntityId,
    idempotencyKey: row.idempotencyKey,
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
  if (
    typeof item.title !== 'string' ||
    typeof item.rationaleSummary !== 'string' ||
    typeof item.dedupeKey !== 'string' ||
    !isEnumValue(AI_ACTION_TYPES, item.actionType)
  ) {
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
    dedupeKey: item.dedupeKey.slice(0, 120),
    title: redactFreeTextPii(item.title).slice(0, 140),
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

export function buildDeterministicScanFindings(context: MaskedScanContext): {
  insights: GeneratedInsightDraft[]
  proposals: GeneratedProposalDraft[]
} {
  const lowStockProducts = context.products.filter(
    (product) => product.stockQty <= product.minStockThreshold
  )
  const totalRevenueIdr = context.recentRollups.reduce((acc, r) => acc + r.netRevenueIdr, 0)
  const healthStatus: BusinessHealthStatus =
    lowStockProducts.length >= 3
      ? 'critical'
      : lowStockProducts.length > 0
        ? 'attention'
        : 'healthy'

  const insights: GeneratedInsightDraft[] = [
    {
      insightType: lowStockProducts.length > 0 ? 'stockout_warning' : 'business_health_pulse',
      healthStatus,
      severity: lowStockProducts.length > 0 ? 'warning' : 'info',
      title:
        lowStockProducts.length > 0
          ? `${lowStockProducts.length} produk mendekati atau di bawah batas minimum stok`
          : 'Kondisi operasional harian toko terpantau stabil',
      summaryText:
        lowStockProducts.length > 0
          ? `Perlu perhatian stok untuk ${lowStockProducts
              .slice(0, 3)
              .map((p) => p.name)
              .join(', ')}.`
          : `Ringkasan omzet 7 hari terakhir tercatat ${formatIdr(totalRevenueIdr)}.`,
      metrics: {
        lowStockCount: lowStockProducts.length,
        recentRevenueIdr: totalRevenueIdr,
        expenseSummaryIdr: context.expenseSummaryIdr
      },
      productId: lowStockProducts[0]?.id ?? null
    }
  ]

  const proposals: GeneratedProposalDraft[] = []
  const topLowStock = lowStockProducts[0]
  const defaultSupplier = context.suppliers[0]
  if (topLowStock && defaultSupplier) {
    const qtyOrdered = Math.max(10, topLowStock.minStockThreshold * 2 - topLowStock.stockQty)
    const unitCostIdr = Math.max(1000, topLowStock.costPriceIdr || 5000)
    proposals.push({
      riskTier: 2,
      actionType: 'po_issue',
      dedupeKey: `po_restock:${topLowStock.id}`,
      title: `Restock ${topLowStock.name} sebanyak ${qtyOrdered} unit`,
      rationaleSummary: `Stok saat ini (${topLowStock.stockQty}) <= batas minimum (${topLowStock.minStockThreshold}).`,
      maskedEvidenceRefs: [`product:${topLowStock.id}`, `supplier:${defaultSupplier.id}`],
      estimatedImpactIdr: qtyOrdered * unitCostIdr,
      proposedPayload: {
        supplierId: defaultSupplier.id,
        items: [{ productId: topLowStock.id, qtyOrdered, unitCostIdr }],
        notes: `Draft otomatis restock ${topLowStock.name}`
      },
      targetEntityType: 'purchase_order',
      targetEntityId: null,
      expectedTargetVersion: topLowStock.catalogVersion
    })
  }

  return { insights, proposals }
}
