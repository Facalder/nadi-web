import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { eq } from 'drizzle-orm'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { workspaceAiPolicies } from '@/server/db/schema'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import {
  hasPendingProposalsForRun,
  markEntityNotificationsReadSafe
} from '@/server/modules/notifications/notification-read-sync'
import { mapProposalDto, parseJsonObjectSafe } from './hitl-analyzer'
import { buildProposalExecutionPlan } from './hitl-execution-builders'
import { buildProposalStatusGuard, updateProposalStatusBatch } from './hitl-mutations'
import { resolveActorApprovalLimits } from './hitl-pii-redactor'
import { findProposalById, findProposalByIdempotency } from './hitl-queries'
import { escalateProposalBatch } from './hitl-rollback.service'
import type { DecideProposalInput, ProposalDto } from './hitl.types'

type ProposalRow = NonNullable<Awaited<ReturnType<typeof findProposalById>>>
type PolicyRow = typeof workspaceAiPolicies.$inferSelect

async function runOnPendingProposal(
  db: AppDatabase,
  existing: ProposalRow,
  write: () => Promise<unknown>,
  committedAt?: Date
): Promise<void> {
  try {
    await write()
  } catch (error) {
    const current = await findProposalById(db, existing.workspaceId, existing.id)
    if (current && committedAt && current.decidedAt?.getTime() === committedAt.getTime()) {
      getLogger().warn({ err: error }, 'Balasan database hilang setelah keputusan tersimpan')
      return
    }
    if (current && current.status !== 'pending_approval') {
      throw new ConflictError('Saran ini sudah diputuskan', 'PROPOSAL_ALREADY_DECIDED')
    }
    throw error
  }
}

async function expireIfPastDeadline(
  db: AppDatabase,
  existing: ProposalRow,
  actorId: string,
  actorRole: string,
  requestId: string | undefined,
  now: Date
) {
  if (!existing.expiresAt || existing.expiresAt.getTime() > now.getTime()) return
  await runOnPendingProposal(db, existing, () =>
    updateProposalStatusBatch(db, {
      workspaceId: existing.workspaceId,
      proposalId: existing.id,
      nextStatus: 'expired',
      action: 'ai_proposal.expired',
      actorId,
      actorRole,
      decisionNote: 'Masa tunggu persetujuan telah kedaluwarsa',
      requestId,
      now
    })
  )
  throw new ConflictError('Saran sudah kedaluwarsa dan tidak dapat dijalankan', 'PROPOSAL_EXPIRED')
}

async function executeApprovedProposalPlan(
  db: AppDatabase,
  workspace: WorkspaceAccessContext,
  existing: ProposalRow,
  policy: PolicyRow,
  input: DecideProposalInput,
  runtime: { actor: AuthActor; bindings: RuntimeBindings },
  requestId: string | undefined,
  now: Date
): Promise<void> {
  const actorId = runtime.actor.userId
  const proposedPayload = parseJsonObjectSafe(existing.proposedPayloadJson)
  if (!proposedPayload) throw new BadRequestError('Isi saran tidak valid')
  const effectivePayload = input.modifiedPayload
    ? { ...proposedPayload, ...input.modifiedPayload }
    : proposedPayload
  const plan = await buildProposalExecutionPlan({
    db,
    workspaceId: workspace.workspaceId,
    proposal: existing,
    payload: effectivePayload,
    actorId,
    actorRole: workspace.roleSlug,
    actorPermissions: workspace.effectivePermissions,
    limits: resolveActorApprovalLimits(workspace, policy),
    isModified: Boolean(input.modifiedPayload),
    decisionNote: input.decisionNote,
    idempotencyKey: input.idempotencyKey,
    requestId,
    now,
    runtime
  })

  if (plan.kind === 'stale_conflict') {
    await runOnPendingProposal(db, existing, () =>
      updateProposalStatusBatch(db, {
        workspaceId: workspace.workspaceId,
        proposalId: existing.id,
        nextStatus: 'stale_conflict',
        action: 'ai_proposal.stale_conflict',
        actorId,
        actorRole: workspace.roleSlug,
        decisionNote: plan.reason,
        requestId,
        now
      })
    )
    throw new ConflictError(`Konflik versi data saat eksekusi: ${plan.reason}`, 'STALE_CONFLICT')
  }

  await runOnPendingProposal(
    db,
    existing,
    () =>
      db.batch([
        buildProposalStatusGuard(db, workspace.workspaceId, existing.id),
        ...plan.statements
      ] as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]),
    now
  )
}

async function settleDecision(
  db: AppDatabase,
  bindings: RuntimeBindings,
  actor: AuthActor,
  existing: ProposalRow,
  status: 'executed' | 'rejected',
  now: Date
): Promise<ProposalDto> {
  const decided = { ...existing, status, decidedBy: actor.userId, decidedAt: now }
  try {
    if (!(await hasPendingProposalsForRun(db, existing.workspaceId, existing.runId))) {
      await markEntityNotificationsReadSafe(
        actor,
        { entityType: 'ai_agent_run', entityId: existing.runId },
        bindings
      )
    }
    const saved = await findProposalById(db, existing.workspaceId, existing.id)
    return mapProposalDto(saved ?? decided)
  } catch (error) {
    getLogger().warn({ err: error }, 'Keputusan tersimpan, tetapi pembacaan ulang gagal')
    return mapProposalDto(decided)
  }
}

async function handleRejectOrEscalate(params: {
  db: AppDatabase
  bindings: RuntimeBindings
  actor: AuthActor
  workspace: WorkspaceAccessContext
  existing: ProposalRow
  policy: PolicyRow
  input: DecideProposalInput
  requestId: string | undefined
  now: Date
}): Promise<ProposalDto | null> {
  const { db, bindings, actor, workspace, existing, policy, input, requestId, now } = params
  if (input.decision === 'escalate') {
    const base = parseJsonObjectSafe(existing.proposedPayloadJson) ?? {}
    const nextPayloadJson = input.modifiedPayload
      ? JSON.stringify({ ...base, ...input.modifiedPayload })
      : existing.proposedPayloadJson
    await runOnPendingProposal(
      db,
      existing,
      () =>
        escalateProposalBatch(db, {
          workspaceId: workspace.workspaceId,
          proposalId: existing.id,
          title: existing.title,
          nextPayloadJson,
          isModified: Boolean(input.modifiedPayload),
          actorId: actor.userId,
          actorRole: workspace.roleSlug,
          note: input.decisionNote,
          requestId,
          now
        }),
      now
    )
    return mapProposalDto(
      (await findProposalById(db, workspace.workspaceId, existing.id)) ?? existing
    )
  }
  if (input.decision !== 'reject') return null
  await runOnPendingProposal(
    db,
    existing,
    () =>
      updateProposalStatusBatch(db, {
        workspaceId: workspace.workspaceId,
        proposalId: existing.id,
        nextStatus: 'rejected',
        action: 'ai_proposal.rejected',
        actorId: actor.userId,
        actorRole: workspace.roleSlug,
        decisionReason: input.decisionReason ?? null,
        decisionNote: input.decisionNote,
        requestId,
        now
      }),
    now
  )
  if (
    policy.autoRestockEnabled &&
    (existing.actionType === 'po_issue' || existing.actionType === 'po_draft')
  ) {
    await db
      .update(workspaceAiPolicies)
      .set({ autoRestockEnabled: false, updatedBy: actor.userId, updatedAt: now })
      .where(eq(workspaceAiPolicies.workspaceId, workspace.workspaceId))
  }
  return settleDecision(db, bindings, actor, existing, 'rejected', now)
}

export async function decidePendingProposal(
  actor: AuthActor,
  proposalId: string,
  input: DecideProposalInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProposalDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (input.idempotencyKey) {
    const idempotent = await findProposalByIdempotency(
      db,
      workspace.workspaceId,
      input.idempotencyKey
    )
    if (idempotent) return mapProposalDto(idempotent)
  }
  const existing = await findProposalById(db, workspace.workspaceId, proposalId)
  if (!existing) throw new NotFoundError('Saran tidak ditemukan')
  if (existing.status === 'executed') return mapProposalDto(existing)

  const policy = (
    await db
      .select()
      .from(workspaceAiPolicies)
      .where(eq(workspaceAiPolicies.workspaceId, workspace.workspaceId))
      .limit(1)
  )[0]
  if (!policy) throw new NotFoundError('Aturan asisten toko tidak ditemukan')
  if (policy.killSwitchActive && input.decision === 'approve') {
    throw new ConflictError(
      'Asisten sedang dihentikan sementara; saran belum bisa dijalankan',
      'KILL_SWITCH_ACTIVE'
    )
  }
  if (existing.status !== 'pending_approval') {
    throw new ConflictError(`Saran tidak berada pada antrean persetujuan (${existing.status})`)
  }
  const now = new Date()
  await expireIfPastDeadline(db, existing, actor.userId, workspace.roleSlug, requestId, now)
  const handled = await handleRejectOrEscalate({
    db,
    bindings,
    actor,
    workspace,
    existing,
    policy,
    input,
    requestId,
    now
  })
  if (handled) return handled

  await executeApprovedProposalPlan(
    db,
    workspace,
    existing,
    policy,
    input,
    { actor, bindings },
    requestId,
    now
  )
  return settleDecision(db, bindings, actor, existing, 'executed', now)
}
