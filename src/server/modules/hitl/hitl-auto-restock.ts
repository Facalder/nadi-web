import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  purchaseOrderItems,
  purchaseOrders,
  workspaceAiPolicies
} from '@/server/db/schema'
import { getLogger } from '@/server/logging/logger'
import { buildProposalExecutionPlan } from './hitl-execution-builders'
import { buildProposalStatusGuard } from './hitl-mutations'
import { findProposalById } from './hitl-queries'
import type { GeneratedProposalDraft } from './hitl.types'

function buildDailyLimitGuard(db: AppDatabase, workspaceId: string, amountIdr: number, now: Date) {
  const since = now.getTime() - 86_400_000
  return db.insert(workspaceAiPolicies).select(
    db
      .select()
      .from(workspaceAiPolicies)
      .where(
        and(
          eq(workspaceAiPolicies.workspaceId, workspaceId),
          or(
            eq(workspaceAiPolicies.autoRestockEnabled, false),
            eq(workspaceAiPolicies.killSwitchActive, true),
            sql`(SELECT COALESCE(SUM(total_idr), 0) FROM ${purchaseOrders}
              WHERE workspace_id = ${workspaceId} AND source_proposal_id IS NOT NULL
              AND approved_by IS NULL AND status <> 'cancelled' AND created_at > ${since})
              + ${amountIdr} > ${workspaceAiPolicies.autoRestockDailyMaxIdr}`
          )
        )
      )
  )
}

function buildOpenOrderGuard(db: AppDatabase, workspaceId: string, productId: string) {
  return db.insert(purchaseOrders).select(
    db
      .select()
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.workspaceId, workspaceId),
          isNull(purchaseOrders.deletedAt),
          inArray(purchaseOrders.status, ['draft', 'issued']),
          sql`EXISTS (SELECT 1 FROM ${purchaseOrderItems}
            WHERE purchase_order_id = ${purchaseOrders}.id AND product_id = ${productId})`
        )
      )
      .limit(1)
  )
}

async function orderAutomatically(
  db: AppDatabase,
  workspaceId: string,
  draft: GeneratedProposalDraft & { id: string },
  maxOrderIdr: number,
  now: Date
): Promise<boolean> {
  const proposal = await findProposalById(db, workspaceId, draft.id)
  if (!proposal || proposal.status !== 'pending_approval') return false
  const plan = await buildProposalExecutionPlan({
    db,
    workspaceId,
    proposal,
    payload: draft.proposedPayload,
    actorId: null,
    actorRole: 'system_assistant',
    limits: { maxPoAmountIdr: maxOrderIdr, maxDiscountPercent: 0 },
    isModified: false,
    now
  })
  if (plan.kind !== 'ready') return false
  const [productId] = draft.maskedEvidenceRefs.map((ref) => ref.replace('product:', ''))
  try {
    await db.batch([
      buildProposalStatusGuard(db, workspaceId, draft.id),
      buildDailyLimitGuard(db, workspaceId, draft.estimatedImpactIdr, now),
      buildOpenOrderGuard(db, workspaceId, productId),
      ...plan.statements
    ] as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
    return true
  } catch (error) {
    getLogger().info({ err: error, workspaceId, proposalId: draft.id }, 'Belanja otomatis ditahan')
    await db
      .update(aiActionProposals)
      .set({
        rationaleSummary: `${draft.rationaleSummary} Perlu izin karena batas belanja otomatis hari ini sudah terpakai.`,
        updatedAt: now
      })
      .where(
        and(
          eq(aiActionProposals.workspaceId, workspaceId),
          eq(aiActionProposals.id, draft.id),
          eq(aiActionProposals.status, 'pending_approval')
        )
      )
    return false
  }
}

export async function runAutoRestock(
  db: AppDatabase,
  options: {
    workspaceId: string
    drafts: ReadonlyArray<GeneratedProposalDraft & { id: string }>
    maxOrderIdr: number
    now: Date
  }
): Promise<Set<string>> {
  const ordered = new Set<string>()
  for (const draft of options.drafts) {
    if (!draft.autoRestock) continue
    const done = await orderAutomatically(
      db,
      options.workspaceId,
      draft,
      options.maxOrderIdr,
      options.now
    )
    if (done) ordered.add(draft.id)
  }
  return ordered
}
