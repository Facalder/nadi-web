import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import {
  AI_ACTION_TYPES,
  AI_PROPOSAL_STATUSES,
  AI_RISK_TIERS,
  AI_TARGET_ENTITY_TYPES,
  PROPOSAL_DECISION_REASONS,
  type AiProposalStatus
} from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiAgentRuns } from './ai-agent-runs'
import { user } from './user'
import { workspaces } from './workspaces'

const PENDING_APPROVAL_STATUS: AiProposalStatus = 'pending_approval'

export const aiActionProposals = sqliteTable(
  'ai_action_proposals',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    runId: text('run_id')
      .notNull()
      .references(() => aiAgentRuns.id, { onDelete: 'cascade' }),
    riskTier: integer('risk_tier').notNull(),
    actionType: text('action_type', { enum: AI_ACTION_TYPES }).notNull(),
    status: text('status', { enum: AI_PROPOSAL_STATUSES }).notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    title: text('title').notNull(),
    rationaleSummary: text('rationale_summary').notNull(),
    maskedEvidenceRefsJson: text('masked_evidence_refs_json').notNull(),
    estimatedImpactIdr: integer('estimated_impact_idr').notNull().default(0),
    proposedPayloadJson: text('proposed_payload_json').notNull(),
    approvedPayloadJson: text('approved_payload_json'),
    targetEntityType: text('target_entity_type', { enum: AI_TARGET_ENTITY_TYPES }),
    targetEntityId: text('target_entity_id'),
    expectedTargetVersion: integer('expected_target_version'),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
    decidedBy: text('decided_by').references(() => user.id, { onDelete: 'set null' }),
    decidedAt: integer('decided_at', { mode: 'timestamp_ms' }),
    decisionReason: text('decision_reason', { enum: PROPOSAL_DECISION_REASONS }),
    decisionNote: text('decision_note'),
    escalatedBy: text('escalated_by').references(() => user.id, { onDelete: 'set null' }),
    escalatedAt: integer('escalated_at', { mode: 'timestamp_ms' }),
    escalatedNote: text('escalated_note'),
    evidenceJson: text('evidence_json'),
    executedAt: integer('executed_at', { mode: 'timestamp_ms' }),
    executedEntityType: text('executed_entity_type'),
    executedEntityId: text('executed_entity_id'),
    idempotencyKey: text('idempotency_key'),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    check(
      'chk_ai_proposals_risk_tier',
      sql`${t.riskTier} IN (${sql.raw(AI_RISK_TIERS.join(', '))})`
    ),
    index('idx_ai_proposals_ws_tier_status_created')
      .on(t.workspaceId, t.riskTier, t.status, t.createdAt)
      .where(isNull(t.deletedAt)),
    uniqueIndex('uq_ai_proposals_ws_dedupe_pending')
      .on(t.workspaceId, t.dedupeKey)
      .where(
        sql`${t.deletedAt} IS NULL AND ${t.status} = ${sql.raw(`'${PENDING_APPROVAL_STATUS}'`)}`
      ),
    uniqueIndex('uq_ai_proposals_ws_idempotency_active')
      .on(t.workspaceId, t.idempotencyKey)
      .where(sql`${t.deletedAt} IS NULL AND ${t.idempotencyKey} IS NOT NULL`),
    index('idx_ai_proposals_expires_pending').on(t.expiresAt).where(isNull(t.deletedAt))
  ]
)
