import { applyD1Migrations } from 'cloudflare:test'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiWorkflows,
  cashflowEntries,
  notifications,
  workspaceRoles
} from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { runDueWorkflowsForCron } from '@/server/modules/chat/chat-workflow-runner'
import { listActiveWorkflowsForCron } from '@/server/modules/chat/chat-workflows.repository'
import {
  createStaffWithSession,
  getPlatformTestBindings,
  platformJsonReq,
  setupPlatformActors,
  type PlatformTestBindings
} from '../support/platform-fixture'

async function verifyWorkflowPermissionAndFairCron(bindings: PlatformTestBindings) {
  const app = createApiApp()
  const { ownerCookie, workspaceId } = await setupPlatformActors(app, bindings)
  const db = createDbClient(bindings.DB)
  const staff = await createStaffWithSession(app, bindings, ownerCookie, {
    name: 'Staf AI Terbatas',
    permissions: ['ai:read', 'ai:approve_draft']
  })
  const blocked = await platformJsonReq(
    app,
    bindings,
    'POST',
    '/chat/workflows',
    {
      name: 'Intip Kas',
      description: 'Coba ringkas pengeluaran',
      triggerType: 'daily_morning',
      actionType: 'cashflow_recap'
    },
    staff.staffCookie
  )
  expect(blocked.status).toBe(403)

  const seededWfId = crypto.randomUUID()
  const now = new Date()
  await db.insert(cashflowEntries).values({
    id: crypto.randomUUID(),
    workspaceId,
    entryType: 'expense',
    category: 'operasional',
    description: 'Biaya rahasia',
    amountIdr: 777000,
    occurredAt: now,
    entrySource: 'manual',
    createdAt: now,
    updatedAt: now
  })
  await db.insert(aiWorkflows).values({
    id: seededWfId,
    workspaceId,
    createdBy: staff.userId,
    name: 'Warisan Intip Kas',
    description: 'Harus dilewati cron',
    triggerType: 'interval',
    conditionJson: JSON.stringify({ intervalMinutes: 5 }),
    actionType: 'cashflow_recap',
    actionConfigJson: JSON.stringify({
      outputChannel: 'notification',
      notificationSeverity: 'info'
    }),
    isActive: true,
    lastRunAt: null,
    createdAt: now,
    updatedAt: now
  })
  await runDueWorkflowsForCron(db, bindings, now)
  const leaked = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.entityId, seededWfId))
  expect(leaked).toHaveLength(0)

  const recent = new Date(now.getTime() - 60_000)
  const neverRunId = crypto.randomUUID()
  for (let i = 0; i < 52; i += 1) {
    await db.insert(aiWorkflows).values({
      id: i === 51 ? neverRunId : crypto.randomUUID(),
      workspaceId,
      createdBy: staff.userId,
      name: `Alur ${i}`,
      description: 'Uji urutan cron',
      triggerType: 'daily_morning',
      conditionJson: '{}',
      actionType: 'stock_check',
      actionConfigJson: '{}',
      isActive: true,
      lastRunAt: i === 51 ? null : recent,
      createdAt: new Date(now.getTime() + i * 1000),
      updatedAt: now
    })
  }
  const batch = await listActiveWorkflowsForCron(db, 50)
  expect(batch.some((wf) => wf.id === neverRunId)).toBe(true)
}

async function verifyRoleLimitEscalationBlocked(bindings: PlatformTestBindings) {
  const app = createApiApp()
  const { ownerCookie, workspaceId } = await setupPlatformActors(app, bindings)
  const db = createDbClient(bindings.DB)
  const staff = await createStaffWithSession(app, bindings, ownerCookie, {
    name: 'Manajer Terbatas',
    permissions: [
      'roles:read',
      'roles:manage',
      'members:read',
      'members:manage',
      'ai:read',
      'ai:approve_draft',
      'ai:approve_critical'
    ],
    maxPoAmountIdr: 100_000,
    maxDiscountPercent: 5
  })
  const highRoleId = crypto.randomUUID()
  const now = new Date()
  await db.insert(workspaceRoles).values({
    id: highRoleId,
    workspaceId,
    systemKey: null,
    slug: 'manajer-tinggi',
    name: 'Manajer Tinggi',
    isSystem: false,
    permissionsJson: JSON.stringify(['ai:read']),
    maxPoAmountIdr: 500_000_000,
    maxDiscountPercent: 50,
    createdAt: now,
    updatedAt: now
  })
  const selfPromote = await platformJsonReq(
    app,
    bindings,
    'PATCH',
    `/members/${staff.memberId}`,
    { roleId: highRoleId },
    staff.staffCookie
  )
  expect(selfPromote.status).toBe(403)
  expect(((await selfPromote.json()) as { error: { code: string } }).error.code).toBe(
    'SELF_ROLE_EDIT_DENIED'
  )

  const runId = crypto.randomUUID()
  const proposalId = crypto.randomUUID()
  await db.insert(aiAgentRuns).values({
    id: runId,
    workspaceId,
    triggerType: 'manual',
    triggeredBy: staff.userId,
    status: 'completed',
    startedAt: now,
    completedAt: now,
    createdAt: now
  })
  await db.insert(aiActionProposals).values({
    id: proposalId,
    workspaceId,
    runId,
    riskTier: 2,
    actionType: 'role_create',
    status: 'pending_approval',
    dedupeKey: `role-esc-${proposalId}`,
    title: 'Buat jabatan batas tinggi',
    rationaleSummary: 'Uji eskalasi batas',
    maskedEvidenceRefsJson: '[]',
    proposedPayloadJson: JSON.stringify({
      name: 'Jabatan Sultan',
      permissions: ['ai:read'],
      maxPoAmountIdr: 900_000_000,
      maxDiscountPercent: 80
    }),
    createdAt: now,
    updatedAt: now
  })
  const approveRes = await platformJsonReq(
    app,
    bindings,
    'POST',
    `/hitl/proposals/${proposalId}/decide`,
    { decision: 'approve' },
    staff.staffCookie
  )
  expect(approveRes.status).toBe(403)
  expect(((await approveRes.json()) as { error: { code: string } }).error.code).toBe(
    'PRIVILEGE_ESCALATION_DENIED'
  )
}

describe('Keamanan RBAC Jalur AI, Workflow, dan Cron Adil', () => {
  const bindings = getPlatformTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menolak workflow tanpa izin domain, menjalankan cron dengan izin pembuat, dan adil di atas 50 workflow', async () => {
    await verifyWorkflowPermissionAndFairCron(bindings)
  })

  it('menolak eskalasi batas PO/diskon via AI maupun ubah jabatan sendiri', async () => {
    await verifyRoleLimitEscalationBlocked(bindings)
  })
})
