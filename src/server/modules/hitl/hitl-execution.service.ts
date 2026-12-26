import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { eq } from 'drizzle-orm'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import { bumpModuleCache, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { workspaceAiPolicies } from '@/server/db/schema'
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
import type { DecideProposalInput, ProposalDto } from './hitl.types'

type ProposalRow = NonNullable<Awaited<ReturnType<typeof findProposalById>>>
type PolicyRow = typeof workspaceAiPolicies.$inferSelect

async function runOnPendingProposal(
  db: AppDatabase,
  existing: ProposalRow,
  write: () => Promise<unknown>
): Promise<void> {
  try {
    await write()
  } catch (error) {
    const current = await findProposalById(db, existing.workspaceId, existing.id)
    if (current && current.status !== 'pending_approval') {
      throw new ConflictError('Saran ini sudah diputuskan', 'PROPOSAL_ALREADY_DECIDED')
    }
    throw error
  }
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
  await bumpModuleCache('hitl', bindings)
  throw new ConflictError('Saran sudah kedaluwarsa dan tidak dapat dijalankan', 'PROPOSAL_EXPIRED')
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
    throw new BadRequestError('Isi saran tidak valid')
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
    actorPermissions: workspace.effectivePermissions,
    limits: resolveActorApprovalLimits(workspace, policy),
    isModified: Boolean(input.modifiedPayload),
    decisionNote: input.decisionNote,
    idempotencyKey: input.idempotencyKey,
    requestId,
    now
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
    await bumpModuleCache('hitl', bindings)
    throw new ConflictError(`Konflik versi data saat eksekusi: ${plan.reason}`, 'STALE_CONFLICT')
  }

  await runOnPendingProposal(db, existing, () =>
    db.batch([
      buildProposalStatusGuard(db, workspace.workspaceId, existing.id),
      ...plan.statements
    ] as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
  )
  const modulesToBump = new Set<string>(['hitl', ...(plan.bumpModules ?? [])])
  if (plan.bumpCatalog) modulesToBump.add('catalog')
  if (plan.bumpPos) modulesToBump.add('pos')
  await Promise.all(Array.from(modulesToBump, (mod) => bumpModuleCache(mod, bindings)))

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
    throw new NotFoundError('Saran tidak ditemukan')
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
    throw new NotFoundError('Aturan asisten toko tidak ditemukan')
  }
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
    await runOnPendingProposal(db, existing, () =>
      updateProposalStatusBatch(db, {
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
    )
    await bumpModuleCache('hitl', bindings)
    if (!(await hasPendingProposalsForRun(db, workspace.workspaceId, existing.runId))) {
      await markEntityNotificationsReadSafe(
        actor,
        { entityType: 'ai_agent_run', entityId: existing.runId },
        bindings
      )
    }
    const updated = await findProposalById(db, workspace.workspaceId, proposalId)
    return mapProposalDto(updated ?? existing)
  }

  const executed = await executeApprovedProposalPlan(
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
  if (!(await hasPendingProposalsForRun(db, workspace.workspaceId, existing.runId))) {
    await markEntityNotificationsReadSafe(
      actor,
      { entityType: 'ai_agent_run', entityId: existing.runId },
      bindings
    )
  }
  return executed
}
