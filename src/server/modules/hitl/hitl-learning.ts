import 'server-only'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  PROPOSAL_DECISION_REASON_LABELS,
  type AiActionType,
  type AiProposalStatus,
  type ProposalDecisionReason
} from '@/shared/enums'
import type { GeneratedProposalDraft, ProposalEvidence } from './hitl.types'

const DAY_MS = 86_400_000
const MIN_DIRECTIONAL_EDITS = 3
const MAX_CORRECTION_RATIO = 0.3

export const REASON_SUPPRESSION_DAYS: Record<ProposalDecisionReason, number> = {
  bad_timing: 3,
  not_suitable: 30,
  too_expensive: APP_CONSTANTS.SUGGESTION_QUIET_DAYS,
  wrong_quantity: APP_CONSTANTS.SUGGESTION_QUIET_DAYS,
  already_handled: APP_CONSTANTS.SUGGESTION_QUIET_DAYS,
  other: APP_CONSTANTS.SUGGESTION_QUIET_DAYS
}

export type DecisionHistoryRow = {
  dedupeKey: string
  actionType: AiActionType
  status: AiProposalStatus
  decisionReason: ProposalDecisionReason | null
  decidedAt: Date | null
  proposedPayloadJson: string
  approvedPayloadJson: string | null
  poStatus?: string | null
  poUpdatedAt?: Date | null
}

export type RestockAdjustment = {
  productId: string
  multiplier: number
  editCount: number
  direction: 'up' | 'down'
}

export function computeProposalConfidence(dataDays: number): 'high' | 'medium' | 'low' {
  if (dataDays >= 21) return 'high'
  if (dataDays >= 7) return 'medium'
  return 'low'
}

export function computeSuppressedDedupeKeys(
  rows: readonly DecisionHistoryRow[],
  now: Date
): Set<string> {
  const suppressed = new Set<string>()
  const nowMs = now.getTime()
  const defaultWindowMs = APP_CONSTANTS.SUGGESTION_QUIET_DAYS * DAY_MS

  for (const row of rows) {
    if (row.status === 'pending_approval') {
      suppressed.add(row.dedupeKey)
      continue
    }
    if (row.status === 'rejected' || row.status === 'dismissed') {
      if (!row.decidedAt) continue
      const days = row.decisionReason
        ? REASON_SUPPRESSION_DAYS[row.decisionReason]
        : APP_CONSTANTS.SUGGESTION_QUIET_DAYS
      if (nowMs - row.decidedAt.getTime() <= days * DAY_MS) {
        suppressed.add(row.dedupeKey)
      }
      continue
    }
    if (
      row.status === 'executed' &&
      row.actionType === 'price_change_apply' &&
      row.decidedAt &&
      nowMs - row.decidedAt.getTime() <= defaultWindowMs
    ) {
      suppressed.add(row.dedupeKey)
      continue
    }
    if (
      row.poStatus === 'cancelled' &&
      row.poUpdatedAt &&
      nowMs - row.poUpdatedAt.getTime() <= defaultWindowMs
    ) {
      suppressed.add(row.dedupeKey)
    }
  }
  return suppressed
}

function parseFirstRestockItem(
  raw: string | null
): { productId: string; qtyOrdered: number } | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as {
      items?: Array<{ productId?: unknown; qtyOrdered?: unknown }>
    }
    const first = parsed.items?.[0]
    if (!first || typeof first.productId !== 'string' || typeof first.qtyOrdered !== 'number') {
      return null
    }
    return { productId: first.productId, qtyOrdered: first.qtyOrdered }
  } catch {
    return null
  }
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

export function learnRestockQuantityAdjustments(
  rows: readonly DecisionHistoryRow[],
  learningResetAt: Date | null
): Map<string, RestockAdjustment> {
  const resetMs = learningResetAt?.getTime() ?? 0
  const byProduct = new Map<string, number[]>()

  for (const row of rows) {
    if (row.status !== 'executed') continue
    if (row.actionType !== 'po_issue' && row.actionType !== 'po_draft') continue
    if (!row.approvedPayloadJson) continue
    if (row.decidedAt && row.decidedAt.getTime() < resetMs) continue

    const proposed = parseFirstRestockItem(row.proposedPayloadJson)
    const approved = parseFirstRestockItem(row.approvedPayloadJson)
    if (!proposed || !approved || proposed.productId !== approved.productId) continue
    if (proposed.qtyOrdered <= 0 || approved.qtyOrdered === proposed.qtyOrdered) continue

    const ratio = (approved.qtyOrdered - proposed.qtyOrdered) / proposed.qtyOrdered
    const list = byProduct.get(proposed.productId) ?? []
    list.push(ratio)
    byProduct.set(proposed.productId, list)
  }

  const adjustments = new Map<string, RestockAdjustment>()
  for (const [productId, ratios] of byProduct) {
    const positives = ratios.filter((r) => r > 0)
    const negatives = ratios.filter((r) => r < 0)
    const dominant =
      positives.length >= MIN_DIRECTIONAL_EDITS && positives.length >= negatives.length
        ? { list: positives, direction: 'up' as const }
        : negatives.length >= MIN_DIRECTIONAL_EDITS
          ? { list: negatives, direction: 'down' as const }
          : null
    if (!dominant) continue
    const med = median(dominant.list)
    const clamped = Math.max(-MAX_CORRECTION_RATIO, Math.min(MAX_CORRECTION_RATIO, med))
    adjustments.set(productId, {
      productId,
      multiplier: Math.round((1 + clamped) * 100) / 100,
      editCount: dominant.list.length,
      direction: dominant.direction
    })
  }
  return adjustments
}

export function applyLearnedRestockAdjustment(
  draft: GeneratedProposalDraft,
  adjustments: ReadonlyMap<string, RestockAdjustment>,
  dataDays: number
): GeneratedProposalDraft {
  const payload = draft.proposedPayload as {
    items?: Array<{ productId: string; qtyOrdered: number; unitCostIdr: number }>
  }
  const first = payload.items?.[0]
  if (!first) return draft
  const adj = adjustments.get(first.productId)
  const baseEvidence: ProposalEvidence = draft.evidence ?? {
    source: 'rule',
    confidence: computeProposalConfidence(dataDays),
    dataDays,
    metrics: []
  }
  if (!adj) return { ...draft, evidence: baseEvidence }

  const nextQty = Math.max(1, Math.round(first.qtyOrdered * adj.multiplier))
  if (nextQty === first.qtyOrdered) return { ...draft, evidence: baseEvidence }
  const nextItems = payload.items!.map((item, idx) =>
    idx === 0 ? { ...item, qtyOrdered: nextQty } : item
  )
  const nextTotal = nextItems.reduce((sum, item) => sum + item.qtyOrdered * item.unitCostIdr, 0)
  return {
    ...draft,
    estimatedImpactIdr: nextTotal,
    proposedPayload: { ...draft.proposedPayload, items: nextItems },
    rationaleSummary: `${draft.rationaleSummary} Disesuaikan dari ${adj.editCount} koreksimu sebelumnya.`,
    evidence: {
      ...baseEvidence,
      adjustedFromEdits: adj.editCount
    }
  }
}

export function buildPreferenceSummaryForContext(
  rows: readonly DecisionHistoryRow[],
  learningResetAt: Date | null
): {
  totalDecided: number
  approvedCount: number
  rejectedCount: number
  topRejectionReasons: string[]
  adjustedProductCount: number
} {
  const resetMs = learningResetAt?.getTime() ?? 0
  const recent = rows.filter((row) => !row.decidedAt || row.decidedAt.getTime() >= resetMs)
  const approvedCount = recent.filter((row) => row.status === 'executed').length
  const rejected = recent.filter((row) => row.status === 'rejected')
  const reasonCounts = new Map<string, number>()
  for (const row of rejected) {
    if (!row.decisionReason) continue
    const label = PROPOSAL_DECISION_REASON_LABELS[row.decisionReason]
    reasonCounts.set(label, (reasonCounts.get(label) ?? 0) + 1)
  }
  const topRejectionReasons = [...reasonCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, count]) => `${label} (${count}x)`)
  const adjustments = learnRestockQuantityAdjustments(recent, learningResetAt)
  return {
    totalDecided: approvedCount + rejected.length,
    approvedCount,
    rejectedCount: rejected.length,
    topRejectionReasons,
    adjustedProductCount: adjustments.size
  }
}
