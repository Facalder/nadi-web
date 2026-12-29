import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bumpModuleCache } from '@/server/api/module-helpers'
import {
  aiAgentRuns,
  auditLogs,
  platformBroadcastDeliveries,
  platformBroadcasts,
  platformSettings,
  platformWatchRuns,
  selfHealExecutions,
  workspaces
} from '@/server/db/schema'
import { HEALING_LIMITS, type SelfHealExecutionDto } from '@/shared/healing-schemas'
import { createMonitoringFixture, type MonitoringFixture } from '../support/monitoring-fixture'

let fx: MonitoringFixture

beforeAll(async () => {
  fx = await createMonitoringFixture()
})

beforeEach(async () => {
  await fx.reset()
  await fx.db.delete(selfHealExecutions)
  await fx.db.delete(platformBroadcastDeliveries)
  await fx.db.delete(platformBroadcasts)
  await fx.db.delete(aiAgentRuns)
  await fx.db.delete(platformSettings)
  await bumpModuleCache('platform', fx.bindings)
})

describe('self-healing platform dan guardrail keamanan', () => {
  it('memulihkan proses pemantauan menggantung 42 menit lalu dan mencatat audit', async () => {
    const staleAt = new Date(Date.now() - 42 * 60_000)
    const runId = crypto.randomUUID()
    await fx.db.insert(platformWatchRuns).values({
      id: runId,
      slotKey: `cron:stale:${runId}`,
      trigger: 'cron',
      status: 'running',
      startedAt: staleAt
    })

    const res = await fx.api<SelfHealExecutionDto[]>('POST', '/admin/healing/run', {
      playbook: 'platform_stale_watch_runs'
    })
    expect(res.status).toBe(200)
    expect(res.data[0]).toMatchObject({
      playbookKey: 'platform_stale_watch_runs',
      status: 'succeeded',
      affectedCount: 1,
      before: { staleWatchRuns: 1 },
      after: { staleWatchRuns: 0, recovered: 1 }
    })

    const [updatedRun] = await fx.db
      .select({ status: platformWatchRuns.status, errorCode: platformWatchRuns.errorCode })
      .from(platformWatchRuns)
      .where(eq(platformWatchRuns.id, runId))
    expect(updatedRun).toEqual({ status: 'failed', errorCode: 'STALE_RUN_RECOVERED' })

    const logs = await fx.db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, res.data[0]!.id))
    expect(logs[0]?.action).toBe('self_heal.platform_stale_watch_runs')
  })

  it('menjaga idempotency slot atomik agar eksekusi ganda pada slot sama dilewati', async () => {
    const staleAt = new Date(Date.now() - 30 * 60_000)
    await fx.db.insert(platformWatchRuns).values({
      id: crypto.randomUUID(),
      slotKey: 'cron:slot-lock-test',
      trigger: 'cron',
      status: 'running',
      startedAt: staleAt
    })

    const [first, second] = await Promise.all([
      fx.api<SelfHealExecutionDto[]>('POST', '/admin/healing/run', {
        playbook: 'platform_stale_watch_runs'
      }),
      fx.api<SelfHealExecutionDto[]>('POST', '/admin/healing/run', {
        playbook: 'platform_stale_watch_runs'
      })
    ])
    const statuses = [first.data[0]!.status, second.data[0]!.status].sort()
    expect(statuses).toEqual(['skipped', 'succeeded'])
  })

  it('melepaskan lease pengiriman email yang macet kembali ke pending', async () => {
    const staleAt = new Date(Date.now() - 30 * 60_000)
    const broadcastId = crypto.randomUUID()
    await fx.db.insert(platformBroadcasts).values({
      id: broadcastId,
      kind: 'maintenance',
      subject: 'Uji lease macet',
      message: 'Isi pesan uji untuk pemulihan lease email macet.',
      status: 'sending',
      leaseExpiresAt: staleAt
    })
    await fx.db.insert(platformBroadcastDeliveries).values({
      broadcastId,
      userId: fx.adminId,
      status: 'sending',
      claimedAt: staleAt,
      batchKey: 'stuck-batch'
    })

    const res = await fx.api<SelfHealExecutionDto[]>('POST', '/admin/healing/run', {
      playbook: 'platform_stale_broadcast_leases'
    })
    expect(res.status).toBe(200)
    expect(res.data[0]).toMatchObject({ status: 'succeeded', affectedCount: 1 })

    const [delivery] = await fx.db
      .select({
        status: platformBroadcastDeliveries.status,
        claimedAt: platformBroadcastDeliveries.claimedAt
      })
      .from(platformBroadcastDeliveries)
      .where(eq(platformBroadcastDeliveries.broadcastId, broadcastId))
    expect(delivery).toEqual({ status: 'pending', claimedAt: null })
  })
})

describe('guardrail blast radius, circuit breaker, dan maintenance', () => {
  it('menahan pemulihan saat jumlah data rusak melebihi batas blast radius', async () => {
    const staleAt = new Date(Date.now() - 30 * 60_000)
    const count = HEALING_LIMITS.maxAffectedPerRun + 1
    const [first, ...rest] = Array.from({ length: count }, (_, idx) =>
      fx.db.insert(platformWatchRuns).values({
        id: crypto.randomUUID(),
        slotKey: `cron:blast:${idx}`,
        trigger: 'cron' as const,
        status: 'running' as const,
        startedAt: staleAt
      })
    )
    await fx.db.batch([first!, ...rest])

    const res = await fx.api<SelfHealExecutionDto[]>('POST', '/admin/healing/run', {
      playbook: 'platform_stale_watch_runs'
    })
    expect(res.status).toBe(200)
    expect(res.data[0]?.status).toBe('blocked_blast_radius')

    const stillRunning = await fx.db
      .select({ id: platformWatchRuns.id })
      .from(platformWatchRuns)
      .where(eq(platformWatchRuns.status, 'running'))
    expect(stillRunning).toHaveLength(count)
  })

  it('membuka circuit breaker setelah 2 kegagalan berturut-turut', async () => {
    const now = Date.now()
    await fx.db.insert(selfHealExecutions).values([
      {
        id: crypto.randomUUID(),
        slotKey: 'cb-fail-1',
        scope: 'platform',
        playbookKey: 'platform_stale_watch_runs',
        trigger: 'manual',
        status: 'failed',
        startedAt: new Date(now - 20 * 60_000),
        completedAt: new Date(now - 19 * 60_000)
      },
      {
        id: crypto.randomUUID(),
        slotKey: 'cb-fail-2',
        scope: 'platform',
        playbookKey: 'platform_stale_watch_runs',
        trigger: 'manual',
        status: 'failed',
        startedAt: new Date(now - 10 * 60_000),
        completedAt: new Date(now - 9 * 60_000)
      }
    ])

    const res = await fx.api<SelfHealExecutionDto[]>('POST', '/admin/healing/run', {
      playbook: 'platform_stale_watch_runs'
    })
    expect(res.status).toBe(200)
    expect(res.data[0]).toMatchObject({
      status: 'blocked_circuit_open',
      errorCode: 'CIRCUIT_OPEN'
    })
  })

  it('menahan pemulihan saat mode pemeliharaan penuh aktif', async () => {
    await fx.db.insert(platformSettings).values({ id: 'default', maintenanceMode: 'full' })
    await bumpModuleCache('platform', fx.bindings)
    const res = await fx.api('POST', '/admin/healing/run', {
      playbook: 'platform_stale_watch_runs'
    })
    expect(res).toMatchObject({ status: 409, code: 'HEALING_BLOCKED_MAINTENANCE' })
  })
})

describe('rbac, anti-idor, dan isolasi tenant self-healing', () => {
  it('menolak pemilik toko mengakses endpoint healing admin dan menolak field liar', async () => {
    const blockedRun = await fx.api(
      'POST',
      '/admin/healing/run',
      { playbook: 'platform_stale_watch_runs' },
      fx.actors.ownerCookie
    )
    const blockedList = await fx.api(
      'GET',
      '/admin/healing/executions',
      undefined,
      fx.actors.ownerCookie
    )
    const strictRejected = await fx.api(
      'POST',
      '/healing/run',
      { playbook: 'workspace_stale_ai_runs', workspaceId: 'toko-lain' },
      fx.actors.ownerCookie
    )
    expect(blockedRun.status).toBe(403)
    expect(blockedList.status).toBe(403)
    expect(strictRejected.status).toBe(422)
  })

  it('hanya memulihkan proses AI milik toko aktif tanpa menyentuh toko lain', async () => {
    const otherWorkspaceId = crypto.randomUUID()
    const [ownerRow] = await fx.db
      .select({ ownerId: workspaces.ownerId })
      .from(workspaces)
      .where(eq(workspaces.id, fx.actors.workspaceId))
    await fx.db.insert(workspaces).values({
      id: otherWorkspaceId,
      name: 'Toko Lain',
      slug: `toko-lain-${otherWorkspaceId.slice(0, 6)}`,
      businessType: 'coffee_shop',
      ownerId: ownerRow!.ownerId,
      status: 'active'
    })

    const staleAt = new Date(Date.now() - 35 * 60_000)
    const ownRunId = crypto.randomUUID()
    const otherRunId = crypto.randomUUID()
    await fx.db.insert(aiAgentRuns).values([
      {
        id: ownRunId,
        workspaceId: fx.actors.workspaceId,
        triggerType: 'proactive_scan',
        status: 'running',
        startedAt: staleAt
      },
      {
        id: otherRunId,
        workspaceId: otherWorkspaceId,
        triggerType: 'proactive_scan',
        status: 'running',
        startedAt: staleAt
      }
    ])

    const res = await fx.api<SelfHealExecutionDto[]>(
      'POST',
      '/healing/run',
      { playbook: 'workspace_stale_ai_runs' },
      fx.actors.ownerCookie
    )
    expect(res.status).toBe(200)
    expect(res.data[0]).toMatchObject({
      scope: 'workspace',
      workspaceId: fx.actors.workspaceId,
      status: 'succeeded',
      affectedCount: 1
    })

    const [ownRun] = await fx.db
      .select({ status: aiAgentRuns.status })
      .from(aiAgentRuns)
      .where(eq(aiAgentRuns.id, ownRunId))
    const [otherRun] = await fx.db
      .select({ status: aiAgentRuns.status })
      .from(aiAgentRuns)
      .where(eq(aiAgentRuns.id, otherRunId))
    expect(ownRun?.status).toBe('failed')
    expect(otherRun?.status).toBe('running')

    const history = await fx.api<SelfHealExecutionDto[]>(
      'GET',
      '/healing/executions',
      undefined,
      fx.actors.ownerCookie
    )
    expect(history.status).toBe(200)
    expect(JSON.stringify(history.data)).not.toContain(otherWorkspaceId)
    expect(JSON.stringify(history.data)).not.toContain('@')
  })
})
