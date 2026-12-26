import 'server-only'
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { NotFoundError } from '@/server/api/errors'
import {
  aiActionProposals,
  aiInsights,
  aiWorkflows,
  businessCalendarEvents,
  customerMessageSimulations
} from '@/server/db/schema'
import { assertNoActiveRow, type TrashEntityHandler } from './trash-shared'

type AiTrashKey =
  | 'business_calendar_event'
  | 'ai_insight'
  | 'ai_action_proposal'
  | 'ai_workflow'
  | 'customer_message_simulation'

export const TRASH_AI_HANDLERS: Record<AiTrashKey, TrashEntityHandler> = {
  business_calendar_event: {
    cacheNamespace: () => 'forecast',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: businessCalendarEvents.id })
        .from(businessCalendarEvents)
        .where(
          and(
            eq(businessCalendarEvents.id, entityId),
            eq(businessCalendarEvents.workspaceId, workspaceId),
            isNotNull(businessCalendarEvents.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Agenda kalender di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(businessCalendarEvents)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(
          and(
            eq(businessCalendarEvents.id, entityId),
            eq(businessCalendarEvents.workspaceId, workspaceId)
          )
        ),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(businessCalendarEvents)
        .where(
          and(
            eq(businessCalendarEvents.id, entityId),
            eq(businessCalendarEvents.workspaceId, workspaceId),
            isNotNull(businessCalendarEvents.deletedAt)
          )
        )
  },
  ai_insight: {
    cacheNamespace: () => 'hitl',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: aiInsights.id })
        .from(aiInsights)
        .where(
          and(
            eq(aiInsights.id, entityId),
            eq(aiInsights.workspaceId, workspaceId),
            isNotNull(aiInsights.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Insight AI di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(aiInsights)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(aiInsights.id, entityId), eq(aiInsights.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(aiInsights)
        .where(
          and(
            eq(aiInsights.id, entityId),
            eq(aiInsights.workspaceId, workspaceId),
            isNotNull(aiInsights.deletedAt)
          )
        )
  },
  ai_action_proposal: {
    cacheNamespace: () => 'hitl',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({
          id: aiActionProposals.id,
          status: aiActionProposals.status,
          dedupeKey: aiActionProposals.dedupeKey,
          idempotencyKey: aiActionProposals.idempotencyKey
        })
        .from(aiActionProposals)
        .where(
          and(
            eq(aiActionProposals.id, entityId),
            eq(aiActionProposals.workspaceId, workspaceId),
            isNotNull(aiActionProposals.deletedAt)
          )
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        throw new NotFoundError('Usulan AI di sampah tidak ditemukan')
      }
      if (row.status === 'pending_approval') {
        await assertNoActiveRow(
          db
            .select({ id: aiActionProposals.id })
            .from(aiActionProposals)
            .where(
              and(
                eq(aiActionProposals.workspaceId, workspaceId),
                eq(aiActionProposals.dedupeKey, row.dedupeKey),
                eq(aiActionProposals.status, 'pending_approval'),
                isNull(aiActionProposals.deletedAt)
              )
            )
            .limit(1),
          'Sudah ada usulan serupa yang menunggu persetujuan'
        )
      }
      if (row.idempotencyKey) {
        await assertNoActiveRow(
          db
            .select({ id: aiActionProposals.id })
            .from(aiActionProposals)
            .where(
              and(
                eq(aiActionProposals.workspaceId, workspaceId),
                eq(aiActionProposals.idempotencyKey, row.idempotencyKey),
                isNull(aiActionProposals.deletedAt)
              )
            )
            .limit(1),
          'Idempotency key usulan bentrok dengan usulan aktif'
        )
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(aiActionProposals)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(
          and(eq(aiActionProposals.id, entityId), eq(aiActionProposals.workspaceId, workspaceId))
        ),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(aiActionProposals)
        .where(
          and(
            eq(aiActionProposals.id, entityId),
            eq(aiActionProposals.workspaceId, workspaceId),
            isNotNull(aiActionProposals.deletedAt)
          )
        )
  },
  ai_workflow: {
    cacheNamespace: () => 'chat',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: aiWorkflows.id })
        .from(aiWorkflows)
        .where(
          and(
            eq(aiWorkflows.id, entityId),
            eq(aiWorkflows.workspaceId, workspaceId),
            isNotNull(aiWorkflows.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Alur kerja asisten di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(aiWorkflows)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(and(eq(aiWorkflows.id, entityId), eq(aiWorkflows.workspaceId, workspaceId))),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(aiWorkflows)
        .where(
          and(
            eq(aiWorkflows.id, entityId),
            eq(aiWorkflows.workspaceId, workspaceId),
            isNotNull(aiWorkflows.deletedAt)
          )
        )
  },
  customer_message_simulation: {
    cacheNamespace: () => 'hitl',
    validateRestore: async (db, workspaceId, entityId) => {
      const rows = await db
        .select({ id: customerMessageSimulations.id })
        .from(customerMessageSimulations)
        .where(
          and(
            eq(customerMessageSimulations.id, entityId),
            eq(customerMessageSimulations.workspaceId, workspaceId),
            isNotNull(customerMessageSimulations.deletedAt)
          )
        )
        .limit(1)
      if (!rows[0]) {
        throw new NotFoundError('Simulasi pesan di sampah tidak ditemukan')
      }
    },
    buildRestore: (db, workspaceId, entityId, now) =>
      db
        .update(customerMessageSimulations)
        .set({ deletedAt: null, deletedBy: null, updatedAt: now })
        .where(
          and(
            eq(customerMessageSimulations.id, entityId),
            eq(customerMessageSimulations.workspaceId, workspaceId)
          )
        ),
    canPurge: async () => true,
    buildHardDelete: (db, workspaceId, entityId) =>
      db
        .delete(customerMessageSimulations)
        .where(
          and(
            eq(customerMessageSimulations.id, entityId),
            eq(customerMessageSimulations.workspaceId, workspaceId),
            isNotNull(customerMessageSimulations.deletedAt)
          )
        )
  }
}
