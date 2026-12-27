import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, gte, sum } from 'drizzle-orm'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import { formatBusinessDate, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { activeProductFilter } from '@/server/db/product-filters'
import { hasRecipeSql } from '@/server/db/recipe-stock'
import {
  aiActionProposals,
  aiAgentRuns,
  auditLogs,
  dailySalesRollups,
  notifications,
  products,
  stockCountTasks,
  workspaces
} from '@/server/db/schema'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { APP_CONSTANTS } from '@/shared/constants'
import { formatNumberId } from '@/shared/format'
import { buildPendingTaskGuard, listStockCountTaskRows } from './hitl-field-check.repository'

const DAY_MS = 86_400_000
type Batch = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

export async function generateAnomalousStockTasks(
  db: AppDatabase,
  workspaceId: string,
  now = new Date()
): Promise<number> {
  const [workspace] = await db
    .select({ timezone: workspaces.timezone })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1)
  if (!workspace) return 0
  const since = addDaysToDateKey(formatBusinessDate(now, workspace.timezone), -21)
  const [prodRows, salesRows, existingPending] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        stockQty: products.stockQty,
        hasRecipe: hasRecipeSql,
        createdAt: products.createdAt
      })
      .from(products)
      .where(
        and(
          eq(products.workspaceId, workspaceId),
          eq(products.itemType, 'finished_good'),
          activeProductFilter()
        )
      )
      .limit(300),
    db
      .select({
        productId: dailySalesRollups.productId,
        units: sum(dailySalesRollups.unitsSold).mapWith(Number)
      })
      .from(dailySalesRollups)
      .where(
        and(
          eq(dailySalesRollups.workspaceId, workspaceId),
          gte(dailySalesRollups.businessDate, since)
        )
      )
      .groupBy(dailySalesRollups.productId),
    db
      .select({ productId: stockCountTasks.productId })
      .from(stockCountTasks)
      .where(
        and(eq(stockCountTasks.workspaceId, workspaceId), eq(stockCountTasks.status, 'pending'))
      )
  ])

  const soldSet = new Set(salesRows.filter((r) => (r.units ?? 0) > 0).map((r) => r.productId))
  const pendingSet = new Set(existingPending.map((r) => r.productId))
  const anomalous = prodRows
    .filter(
      (p) =>
        p.stockQty > 0 &&
        !p.hasRecipe &&
        Math.floor((now.getTime() - p.createdAt.getTime()) / DAY_MS) >= 21 &&
        !soldSet.has(p.id) &&
        !pendingSet.has(p.id)
    )
    .slice(0, 5)
  if (anomalous.length === 0) return 0
  const insertBatch: BatchItem<'sqlite'>[] = anomalous.map((p) =>
    db.insert(stockCountTasks).values({
      workspaceId,
      productId: p.id,
      expectedQty: p.stockQty,
      status: 'pending',
      reason: `Tercatat ${formatNumberId(p.stockQty)} di sistem, tetapi tidak ada penjualan dalam 21 hari terakhir. Mohon hitung stok fisik.`,
      createdAt: now,
      updatedAt: now
    })
  )
  await db.batch(insertBatch as Batch)
  return anomalous.length
}

export async function listStockCountTasks(actor: AuthActor, bindings: RuntimeBindings) {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const rows = await listStockCountTaskRows(db, workspaceId)

  return rows.map((row) => ({
    ...row,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }))
}

function buildDiscrepancyStatements(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    task: {
      id: string
      productId: string
      expectedQty: number
      productName: string
      catalogVersion: number
    }
    countedQty: number
    note?: string
    proposalId: string
    now: Date
  }
): BatchItem<'sqlite'>[] {
  const { workspaceId, actorId, task, countedQty, note, proposalId, now } = params
  const delta = countedQty - task.expectedQty
  const runId = crypto.randomUUID()
  const expiresAt = new Date(now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000)
  return [
    db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId,
      triggerType: 'manual',
      triggeredBy: actorId,
      status: 'completed',
      modelId: 'field-check',
      startedAt: now,
      completedAt: now,
      createdAt: now
    }),
    db.insert(aiActionProposals).values({
      id: proposalId,
      workspaceId,
      runId,
      riskTier: 2,
      actionType: 'stock_adjustment_apply',
      status: 'pending_approval',
      dedupeKey: `field_check:${task.id}`,
      title: `Koreksi stok ${task.productName} (${delta > 0 ? `+${delta}` : delta})`,
      rationaleSummary: `Hasil cek lapangan staf: stok catatan ${formatNumberId(task.expectedQty)}, fisik ${formatNumberId(countedQty)}.${note ? ` Catatan: ${note}` : ''}`,
      maskedEvidenceRefsJson: JSON.stringify([`product:${task.productId}`]),
      estimatedImpactIdr: 0,
      proposedPayloadJson: JSON.stringify({
        productId: task.productId,
        productName: task.productName,
        qtyDelta: delta,
        expectedCatalogVersion: task.catalogVersion
      }),
      targetEntityType: 'product',
      targetEntityId: task.productId,
      expectedTargetVersion: task.catalogVersion,
      evidenceJson: JSON.stringify({
        source: 'rule',
        confidence: 'high',
        dataDays: 1,
        metrics: [
          { label: 'Stok catatan', value: String(task.expectedQty) },
          { label: 'Hitungan fisik', value: String(countedQty) }
        ]
      }),
      expiresAt,
      createdAt: now,
      updatedAt: now
    }),
    db.insert(notifications).values({
      workspaceId,
      recipientUserId: null,
      permissionScope: 'ai:approve_critical',
      category: 'ai_approval',
      severity: 'warning',
      eventKey: 'ai.field_check.discrepancy',
      sourceModule: 'hitl',
      title: `Selisih stok lapangan: ${task.productName}`,
      body: `Staf menghitung ${formatNumberId(countedQty)} (catatan ${formatNumberId(task.expectedQty)}). Tinjau di Perlu Keputusan.`,
      entityType: 'ai_action_proposal',
      entityId: proposalId,
      createdAt: now
    })
  ]
}

export async function submitStockCountTask(
  actor: AuthActor,
  taskId: string,
  input: { countedQty: number; note?: string },
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ taskId: string; status: 'submitted' | 'resolved'; proposalId: string | null }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const now = new Date()

  const task = (
    await db
      .select({
        id: stockCountTasks.id,
        productId: stockCountTasks.productId,
        expectedQty: products.stockQty,
        status: stockCountTasks.status,
        productName: products.name,
        catalogVersion: products.catalogVersion
      })
      .from(stockCountTasks)
      .innerJoin(products, eq(products.id, stockCountTasks.productId))
      .where(
        and(eq(stockCountTasks.workspaceId, workspace.workspaceId), eq(stockCountTasks.id, taskId))
      )
      .limit(1)
  )[0]
  if (!task) throw new NotFoundError('Tugas hitung stok tidak ditemukan')
  if (task.status !== 'pending') {
    throw new ConflictError('Tugas hitung stok ini sudah diselesaikan sebelumnya')
  }
  const proposalId = input.countedQty !== task.expectedQty ? crypto.randomUUID() : null
  const nextStatus = proposalId ? 'submitted' : 'resolved'
  const statements = proposalId
    ? buildDiscrepancyStatements(db, {
        workspaceId: workspace.workspaceId,
        actorId: actor.userId,
        task,
        countedQty: input.countedQty,
        note: input.note,
        proposalId,
        now
      })
    : []

  const allStatements: BatchItem<'sqlite'>[] = [
    buildPendingTaskGuard(db, taskId),
    ...statements,
    db
      .update(stockCountTasks)
      .set({
        expectedQty: task.expectedQty,
        countedQty: input.countedQty,
        status: nextStatus,
        proposalId,
        submittedBy: actor.userId,
        submittedAt: now,
        updatedAt: now
      })
      .where(
        and(eq(stockCountTasks.workspaceId, workspace.workspaceId), eq(stockCountTasks.id, taskId))
      ),
    db.insert(auditLogs).values({
      workspaceId: workspace.workspaceId,
      requestId: requestId ?? null,
      eventCategory: 'hitl',
      action: 'stock_count_task.submitted',
      entityType: 'stock_count_task',
      entityId: taskId,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      executionStatus: nextStatus,
      occurredAt: now
    })
  ]
  await db.batch(allStatements as Batch)
  return { taskId, status: nextStatus, proposalId }
}
