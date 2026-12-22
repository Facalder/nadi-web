import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { eq } from 'drizzle-orm'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import { bumpModuleCache, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { workspaceAiPolicies } from '@/server/db/schema'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import { APP_CONSTANTS } from '@/shared/constants'
import { mapProposalDto, parseJsonObjectSafe } from './hitl-analyzer'
import { buildProposalExecutionPlan } from './hitl-execution-builders'
import { updateProposalStatusBatch } from './hitl-mutations'
import { resolveActorApprovalLimits } from './hitl-pii-redactor'
import { findProposalById, findProposalByIdempotency } from './hitl-queries'
import type { DecideProposalInput, ProposalDto } from './hitl.types'

type ProposalRow = NonNullable<Awaited<ReturnType<typeof findProposalById>>>
type PolicyRow = typeof workspaceAiPolicies.$inferSelect

export async function promoteDraftProposal(
  actor: AuthActor,
  proposalId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProposalDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findProposalById(db, workspace.workspaceId, proposalId)
  if (!existing) {
    throw new NotFoundError('Proposal tidak ditemukan')
  }
  if (existing.status !== 'draft') {
    throw new ConflictError(
      'Hanya proposal berstatus draft yang dapat diajukan ke antrean persetujuan'
    )
  }
  const now = new Date()
  const expiresAt = new Date(now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000)
  await updateProposalStatusBatch(db, {
    workspaceId: workspace.workspaceId,
    proposalId,
    nextStatus: 'pending_approval',
    action: 'ai_proposal.promoted',
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    expiresAt,
    requestId,
    now
  })
  await bumpModuleCache('hitl', bindings)
  const updated = await findProposalById(db, workspace.workspaceId, proposalId)
  return mapProposalDto(updated ?? existing)
}

export async function dismissDraftProposal(
  actor: AuthActor,
  proposalId: string,
  bindings: RuntimeBindings,
  decisionNote?: string,
  requestId?: string
): Promise<ProposalDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findProposalById(db, workspace.workspaceId, proposalId)
  if (!existing) {
    throw new NotFoundError('Proposal tidak ditemukan')
  }
  if (existing.status !== 'draft') {
    throw new ConflictError('Hanya proposal berstatus draft yang dapat diabaikan')
  }
  const now = new Date()
  await updateProposalStatusBatch(db, {
    workspaceId: workspace.workspaceId,
    proposalId,
    nextStatus: 'dismissed',
    action: 'ai_proposal.dismissed',
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    decisionNote,
    requestId,
    now
  })
  await bumpModuleCache('hitl', bindings)
  const updated = await findProposalById(db, workspace.workspaceId, proposalId)
  return mapProposalDto(updated ?? existing)
}

async function expireIfPastDeadline(
  db: AppDatabase,
  bindings: RuntimeBindings,
  existing: ProposalRow,
  actorId: string,
  actorRole: string,
  requestId: string | undefined,
  now: Date
) {
  if (!existing.expiresAt || existing.expiresAt.getTime() > now.getTime()) {
    return
  }
  await updateProposalStatusBatch(db, {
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
  await bumpModuleCache('hitl', bindings)
  throw new ConflictError(
    'Proposal sudah kedaluwarsa dan tidak dapat dieksekusi',
    'PROPOSAL_EXPIRED'
  )
}

async function executeApprovedProposalPlan(
  db: AppDatabase,
  bindings: RuntimeBindings,
  workspace: WorkspaceAccessContext,
  existing: ProposalRow,
  policy: PolicyRow,
  input: DecideProposalInput,
  actorId: string,
  requestId: string | undefined,
  now: Date
): Promise<ProposalDto> {
  const proposedPayload = parseJsonObjectSafe(existing.proposedPayloadJson)
  if (!proposedPayload) {
    throw new BadRequestError('Payload proposal tidak valid')
  }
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
    limits: resolveActorApprovalLimits(workspace, policy),
    isModified: Boolean(input.modifiedPayload),
    decisionNote: input.decisionNote,
    idempotencyKey: input.idempotencyKey,
    requestId,
    now
  })

  if (plan.kind === 'stale_conflict') {
    await updateProposalStatusBatch(db, {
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
    await bumpModuleCache('hitl', bindings)
    throw new ConflictError(`Konflik versi data saat eksekusi: ${plan.reason}`, 'STALE_CONFLICT')
  }

  await db.batch(plan.statements as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
  const cacheBumps = [bumpModuleCache('hitl', bindings)]
  if (plan.bumpCatalog) cacheBumps.push(bumpModuleCache('catalog', bindings))
  if (plan.bumpPos) cacheBumps.push(bumpModuleCache('pos', bindings))
  await Promise.all(cacheBumps)

  const executed = await findProposalById(db, workspace.workspaceId, existing.id)
  return mapProposalDto(executed ?? existing)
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
    if (idempotent) {
      return mapProposalDto(idempotent)
    }
  }

  const existing = await findProposalById(db, workspace.workspaceId, proposalId)
  if (!existing) {
    throw new NotFoundError('Proposal tidak ditemukan')
  }
  if (existing.status === 'executed') {
    return mapProposalDto(existing)
  }

  const policyRows = await db
    .select()
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspace.workspaceId))
    .limit(1)
  const policy = policyRows[0]
  if (!policy) {
    throw new NotFoundError('Kebijakan AI workspace tidak ditemukan')
  }
  if (policy.killSwitchActive && input.decision === 'approve') {
    throw new ConflictError(
      'Kill switch AI sedang aktif; eksekusi proposal ditangguhkan',
      'KILL_SWITCH_ACTIVE'
    )
  }
  if (existing.status !== 'pending_approval') {
    throw new ConflictError(`Proposal tidak berada pada antrean persetujuan (${existing.status})`)
  }

  const now = new Date()
  await expireIfPastDeadline(
    db,
    bindings,
    existing,
    actor.userId,
    workspace.roleSlug,
    requestId,
    now
  )

  if (input.decision === 'reject') {
    await updateProposalStatusBatch(db, {
      workspaceId: workspace.workspaceId,
      proposalId,
      nextStatus: 'rejected',
      action: 'ai_proposal.rejected',
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      decisionNote: input.decisionNote,
      requestId,
      now
    })
    await bumpModuleCache('hitl', bindings)
    const updated = await findProposalById(db, workspace.workspaceId, proposalId)
    return mapProposalDto(updated ?? existing)
  }

  return executeApprovedProposalPlan(
    db,
    bindings,
    workspace,
    existing,
    policy,
    input,
    actor.userId,
    requestId,
    now
  )
}
