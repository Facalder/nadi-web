import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, isNull } from 'drizzle-orm'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import {
  aiActionProposals,
  auditLogs,
  notifications,
  promos,
  purchaseOrders,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { buildProposalStatusGuard } from './hitl-mutations'
import { findProposalById } from './hitl-queries'

type Batch = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

export async function escalateProposalBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    proposalId: string
    title: string
    nextPayloadJson: string
    isModified: boolean
    actorId: string
    actorRole: string
    note?: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    buildProposalStatusGuard(db, params.workspaceId, params.proposalId),
    db
      .update(aiActionProposals)
      .set({
        proposedPayloadJson: params.nextPayloadJson,
        escalatedBy: params.actorId,
        escalatedAt: params.now,
        escalatedNote: params.note ?? 'Diajukan ke pemilik untuk persetujuan',
        updatedAt: params.now
      })
      .where(
        and(
          eq(aiActionProposals.workspaceId, params.workspaceId),
          eq(aiActionProposals.id, params.proposalId)
        )
      ),
    db.insert(notifications).values({
      workspaceId: params.workspaceId,
      recipientUserId: null,
      permissionScope: 'ai:governance',
      category: 'ai_approval',
      severity: 'warning',
      eventKey: 'ai.proposal.escalated',
      sourceModule: 'hitl',
      title: `Perlu persetujuan pemilik: ${params.title}`,
      body: params.note ?? 'Telah ditinjau manajer dan menunggu keputusan pemilik.',
      entityType: 'ai_action_proposal',
      entityId: params.proposalId,
      createdAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_proposal.escalated',
      entityType: 'ai_action_proposal',
      entityId: params.proposalId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: params.isModified ? params.nextPayloadJson : null,
      executionStatus: 'pending_approval',
      occurredAt: params.now
    })
  ])
}

async function buildRollbackTargetStatements(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    executedEntityType: string | null
    executedEntityId: string
    decidedBy: string | null
    now: Date
  }
): Promise<{ statements: BatchItem<'sqlite'>[]; downgradedAutoRestock: boolean }> {
  const { workspaceId, actorId, executedEntityType, executedEntityId, decidedBy, now } = params
  if (executedEntityType === 'promo') {
    const rows = await db
      .select({ id: promos.id, isActive: promos.isActive, catalogVersion: promos.catalogVersion })
      .from(promos)
      .where(
        and(
          eq(promos.workspaceId, workspaceId),
          eq(promos.id, executedEntityId),
          isNull(promos.deletedAt)
        )
      )
      .limit(1)
    const target = rows[0]
    if (!target) throw new NotFoundError('Promo hasil saran tidak ditemukan')
    if (!target.isActive) throw new ConflictError('Promo sudah dalam keadaan nonaktif')
    return {
      statements: [
        db
          .update(promos)
          .set({ isActive: false, catalogVersion: target.catalogVersion + 1, updatedAt: now })
          .where(and(eq(promos.workspaceId, workspaceId), eq(promos.id, target.id)))
      ],
      downgradedAutoRestock: false
    }
  }
  if (executedEntityType === 'purchase_order') {
    const rows = await db
      .select({ id: purchaseOrders.id, status: purchaseOrders.status })
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.workspaceId, workspaceId),
          eq(purchaseOrders.id, executedEntityId),
          isNull(purchaseOrders.deletedAt)
        )
      )
      .limit(1)
    const target = rows[0]
    if (!target) throw new NotFoundError('Pesanan belanja hasil saran tidak ditemukan')
    if (target.status !== 'issued' && target.status !== 'draft') {
      throw new ConflictError(
        'Pesanan yang sudah diterima atau dibatalkan tidak bisa ditarik kembali'
      )
    }
    const statements: BatchItem<'sqlite'>[] = [
      db
        .update(purchaseOrders)
        .set({ status: 'cancelled', updatedAt: now })
        .where(and(eq(purchaseOrders.workspaceId, workspaceId), eq(purchaseOrders.id, target.id)))
    ]
    const downgradedAutoRestock = decidedBy === null
    if (downgradedAutoRestock) {
      statements.push(
        db
          .update(workspaceAiPolicies)
          .set({ autoRestockEnabled: false, updatedBy: actorId, updatedAt: now })
          .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
      )
    }
    return { statements, downgradedAutoRestock }
  }
  throw new BadRequestError('Jenis tindakan ini tidak mendukung tarik kembali otomatis')
}

export async function rollbackExecutedProposal(
  actor: AuthActor,
  proposalId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{
  rolledBack: true
  entityType: string
  entityId: string
  downgradedAutoRestock: boolean
}> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const proposal = await findProposalById(db, workspace.workspaceId, proposalId)
  if (!proposal) throw new NotFoundError('Saran tidak ditemukan')
  if (proposal.status !== 'executed' || !proposal.executedEntityId) {
    throw new ConflictError('Hanya saran yang sudah dijalankan yang bisa ditarik kembali')
  }

  const now = new Date()
  const { statements, downgradedAutoRestock } = await buildRollbackTargetStatements(db, {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    executedEntityType: proposal.executedEntityType,
    executedEntityId: proposal.executedEntityId,
    decidedBy: proposal.decidedBy,
    now
  })

  statements.push(
    db
      .update(aiActionProposals)
      .set({
        decisionReason: 'not_suitable',
        decisionNote: 'Ditarik kembali setelah dijalankan',
        updatedAt: now
      })
      .where(
        and(
          eq(aiActionProposals.workspaceId, workspace.workspaceId),
          eq(aiActionProposals.id, proposal.id)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: workspace.workspaceId,
      requestId: requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_proposal.rolled_back',
      entityType: 'ai_action_proposal',
      entityId: proposal.id,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      executionStatus: 'rolled_back',
      occurredAt: now
    })
  )

  await db.batch(statements as Batch)
  return {
    rolledBack: true,
    entityType: proposal.executedEntityType!,
    entityId: proposal.executedEntityId,
    downgradedAutoRestock
  }
}
