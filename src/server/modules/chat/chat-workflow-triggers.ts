import 'server-only'
import { and, eq, gt, gte, isNull, lt, sql } from 'drizzle-orm'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import { activeProductFilter } from '@/server/db/product-filters'
import { availableQtySql } from '@/server/db/recipe-stock'
import {
  cashflowEntries,
  dailySalesRollups,
  posShifts,
  products,
  workspaceAiPolicies
} from '@/server/db/schema'
import { loadWorkspacePurchasePlan } from '@/server/modules/forecast/purchase-plan.service'
import { buildRestockDrafts } from '@/server/modules/hitl/hitl-rules'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import type {
  ChatWorkflowActionValue,
  ChatWorkflowTriggerValue,
  WorkflowActionConfig,
  WorkflowConditionConfig
} from '@/shared/chat-schemas'
import { formatIdr } from '@/shared/format'

const DAY_MS = 86_400_000
const EVENT_TRIGGERS = new Set<ChatWorkflowTriggerValue>([
  'low_stock',
  'shift_closed',
  'expense_spike',
  'sales_below_target'
])

export const isEventWorkflowTrigger = (triggerType: ChatWorkflowTriggerValue): boolean =>
  EVENT_TRIGGERS.has(triggerType)

export async function evaluateEventWorkflowTrigger(
  db: AppDatabase,
  params: {
    workspaceId: string
    triggerType: ChatWorkflowTriggerValue
    condition: WorkflowConditionConfig
    lastRunAt: Date | null
    timezone: string
    now: Date
  }
): Promise<boolean> {
  const { workspaceId, triggerType, condition, lastRunAt, timezone, now } = params
  const cooldownMs = (condition.cooldownHours ?? 6) * 3_600_000
  if (lastRunAt && now.getTime() - lastRunAt.getTime() < cooldownMs) return false

  if (triggerType === 'low_stock') {
    const buffer = condition.stockBufferMultiplier ?? 1
    const catFilter = condition.categoryFilter?.trim().toLowerCase()
    const rows = await db
      .select({
        category: products.category,
        stockQty: availableQtySql,
        minStockThreshold: products.minStockThreshold
      })
      .from(products)
      .where(and(eq(products.workspaceId, workspaceId), activeProductFilter()))
      .limit(300)
    return rows.some(
      (row) =>
        (!catFilter || row.category.toLowerCase().includes(catFilter)) &&
        row.stockQty <= row.minStockThreshold * buffer
    )
  }

  if (triggerType === 'shift_closed') {
    const since = lastRunAt ?? new Date(now.getTime() - cooldownMs)
    const rows = await db
      .select({ id: posShifts.id })
      .from(posShifts)
      .where(
        and(
          eq(posShifts.workspaceId, workspaceId),
          eq(posShifts.status, 'closed'),
          gt(posShifts.closedAt, since),
          isNull(posShifts.deletedAt)
        )
      )
      .limit(1)
    return rows.length > 0
  }

  if (triggerType === 'expense_spike') {
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS)
    const recent = await db
      .select({ total: sql<number>`COALESCE(SUM(${cashflowEntries.amountIdr}), 0)` })
      .from(cashflowEntries)
      .where(
        and(
          eq(cashflowEntries.workspaceId, workspaceId),
          eq(cashflowEntries.entryType, 'expense'),
          gte(cashflowEntries.occurredAt, weekAgo),
          isNull(cashflowEntries.deletedAt)
        )
      )
    const recentTotal = Number(recent[0]?.total ?? 0)
    if (condition.thresholdAmountIdr && condition.thresholdAmountIdr > 0) {
      return recentTotal > condition.thresholdAmountIdr
    }
    const monthAgo = new Date(now.getTime() - 28 * DAY_MS)
    const prior = await db
      .select({ total: sql<number>`COALESCE(SUM(${cashflowEntries.amountIdr}), 0)` })
      .from(cashflowEntries)
      .where(
        and(
          eq(cashflowEntries.workspaceId, workspaceId),
          eq(cashflowEntries.entryType, 'expense'),
          gte(cashflowEntries.occurredAt, monthAgo),
          lt(cashflowEntries.occurredAt, weekAgo),
          isNull(cashflowEntries.deletedAt)
        )
      )
    const priorWeekly = Number(prior[0]?.total ?? 0) / 3
    return priorWeekly > 0 && recentTotal > priorWeekly * 1.5
  }

  if (triggerType === 'sales_below_target') {
    const target = condition.thresholdAmountIdr ?? 0
    if (target <= 0) return false
    const today = formatBusinessDate(now, timezone || 'Asia/Jakarta')
    const rows = await db
      .select({ total: sql<number>`COALESCE(SUM(${dailySalesRollups.netRevenueIdr}), 0)` })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          eq(dailySalesRollups.businessDate, today)
        )
      )
    return Number(rows[0]?.total ?? 0) < target
  }

  return false
}

export async function buildWorkflowProposalDrafts(
  db: AppDatabase,
  params: {
    workspaceId: string
    workflowId: string
    workflowName: string
    actionType: ChatWorkflowActionValue
    actionConfig: WorkflowActionConfig
    now: Date
  }
): Promise<{ drafts: GeneratedProposalDraft[]; summarySuffix: string }> {
  const { workspaceId, workflowId, workflowName, actionType, actionConfig, now } = params
  const policyRows = await db
    .select({
      autoRestockEnabled: workspaceAiPolicies.autoRestockEnabled,
      autoRestockMaxOrderIdr: workspaceAiPolicies.autoRestockMaxOrderIdr,
      maxDiscountPercent: workspaceAiPolicies.maxDiscountPercent
    })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  const policy = policyRows[0] ?? {
    autoRestockEnabled: false,
    autoRestockMaxOrderIdr: 500000,
    maxDiscountPercent: 30
  }

  if (actionType === 'restock_draft') {
    const plan = await loadWorkspacePurchasePlan(db, workspaceId, now)
    const built = buildRestockDrafts(plan, policy)
    const drafts: GeneratedProposalDraft[] = built.proposals.slice(0, 5).map((item) => ({
      ...item,
      riskTier: 1,
      actionType: 'po_draft',
      autoRestock: false
    }))
    const summarySuffix =
      drafts.length > 0
        ? ` Disiapkan ${drafts.length} draf belanja stok di Antrean Persetujuan.`
        : ''
    return { drafts, summarySuffix }
  }

  if (actionType === 'promo_suggest') {
    const discountValue = Math.min(
      Math.max(1, actionConfig.maxDiscountPercent ?? 10),
      policy.maxDiscountPercent
    )
    const durationDays = actionConfig.promoDurationDays ?? 7
    const dateTag = formatBusinessDate(now, 'Asia/Jakarta')
    const draft: GeneratedProposalDraft = {
      riskTier: 1,
      actionType: 'promo_draft',
      dedupeKey: `wf_promo:${workflowId}:${dateTag}`,
      title: `Promo ${workflowName} (${discountValue}%)`,
      rationaleSummary: `Draf promo otomatis dari alur kerja "${workflowName}": diskon ${discountValue}% berlaku ${durationDays} hari.`,
      maskedEvidenceRefs: [`workflow:${workflowId}`],
      estimatedImpactIdr: 0,
      proposedPayload: {
        name: `Promo ${workflowName}`.slice(0, 80),
        promoType: 'percentage',
        discountValue,
        minPurchaseIdr: 0,
        durationDays
      },
      targetEntityType: 'promo',
      targetEntityId: null,
      expectedTargetVersion: null
    }
    return {
      drafts: [draft],
      summarySuffix: ` Disiapkan draf promo ${discountValue}% (${durationDays} hari) di Antrean Persetujuan.`
    }
  }

  if (actionType === 'cashflow_recap' && actionConfig.outputChannel === 'proposal') {
    return {
      drafts: [],
      summarySuffix: ` Ringkasan arus kas tidak membuat draf persetujuan (${formatIdr(0)}).`
    }
  }

  return { drafts: [], summarySuffix: '' }
}
