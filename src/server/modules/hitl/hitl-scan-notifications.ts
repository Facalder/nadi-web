import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { dispatchNotificationSafe } from '@/server/modules/notifications/notifications.service'
import { AI_ACTION_TYPE_LABELS } from '@/shared/format'
import type { GeneratedProposalDraft, InsightDto } from './hitl.types'

type Outcome = {
  workspaceId: string
  runId: string
  autoOrders: number
  pending: ReadonlyArray<GeneratedProposalDraft>
  latestInsight: InsightDto | null
  emailOwner: boolean
  now: Date
}

export async function announceScanOutcome(
  _db: AppDatabase,
  bindings: RuntimeBindings,
  outcome: Outcome
): Promise<void> {
  if (outcome.autoOrders > 0) {
    await dispatchNotificationSafe(
      {
        eventKey: 'hitl.auto_orders_created',
        workspaceId: outcome.workspaceId,
        runId: outcome.runId,
        autoOrders: outcome.autoOrders
      },
      bindings
    )
  }

  if (outcome.pending.length === 0) {
    if (outcome.latestInsight) {
      await dispatchNotificationSafe(
        {
          eventKey: 'hitl.insight_recorded',
          workspaceId: outcome.workspaceId,
          runId: outcome.runId,
          severity: outcome.latestInsight.severity,
          title: outcome.latestInsight.title,
          summaryText: outcome.latestInsight.summaryText
        },
        bindings
      )
    }
    return
  }

  const [first] = outcome.pending
  await dispatchNotificationSafe(
    {
      eventKey: 'hitl.proposals_pending',
      workspaceId: outcome.workspaceId,
      runId: outcome.runId,
      pendingCount: outcome.pending.length,
      previewTitles: outcome.pending.map((draft) => draft.title),
      firstProposal: first
        ? {
            title: first.title,
            actionTypeLabel: AI_ACTION_TYPE_LABELS[first.actionType] ?? 'Saran asisten',
            riskTier: first.riskTier,
            rationaleSummary: first.rationaleSummary,
            estimatedImpactIdr: first.estimatedImpactIdr
          }
        : undefined,
      emailOwner: outcome.emailOwner,
      now: outcome.now
    },
    bindings
  )
}
