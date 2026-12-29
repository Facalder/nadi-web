import { and, eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { platformIncidentReceipts, platformIncidents, posTransactions } from '@/server/db/schema'
import { handleScheduledCron } from '@/server/modules/hitl/hitl-cron.service'
import { runAdminWatch } from '@/server/modules/monitoring/monitoring-watch.service'
import type { CursorPage } from '@/shared/api-contract'
import type { IncidentDto, MonitoringOverviewDto } from '@/shared/monitoring-schemas'
import type { AppPulseDto } from '@/shared/pulse-schemas'
import { createMonitoringFixture, type MonitoringFixture } from '../support/monitoring-fixture'

const MINUTE = 60_000
let fx: MonitoringFixture

beforeAll(async () => {
  fx = await createMonitoringFixture()
})

beforeEach(() => fx.reset())

describe('pengawasan otomatis', () => {
  it('mencatat masalah dari jadwal, mengirim email setelah masa tenggang, lalu berhenti', async () => {
    const start = new Date()
    await fx.recordServerErrors(60, start)
    await handleScheduledCron('*/5 * * * *', fx.bindings, start)

    const first = await fx.api<CursorPage<IncidentDto>>('GET', '/admin/monitoring/incidents')
    const incident = first.data.items.find((item) => item.kind === 'system_api_errors')!
    expect(incident).toMatchObject({ severity: 'critical', status: 'open', seen: false })
    expect(incident.analysisSource).toBe('rule')
    expect(fx.adminInbox()).toHaveLength(0)

    const pulse = await fx.api<AppPulseDto>('GET', '/pulse')
    expect(pulse.data.adminAlerts?.unseenCount).toBe(1)

    const later = new Date(start.getTime() + 11 * MINUTE)
    await runAdminWatch(fx.bindings, { trigger: 'cron', now: later })
    expect(fx.adminInbox()).toHaveLength(1)
    expect(fx.adminInbox()[0]!.subject).toContain('Kritis: Server gagal 60 kali')

    await runAdminWatch(fx.bindings, {
      trigger: 'cron',
      now: new Date(later.getTime() + 5 * MINUTE)
    })
    expect(fx.adminInbox()).toHaveLength(1)
  })

  it('tidak mengirim email bila admin sudah melihat peringatannya di web', async () => {
    const start = new Date()
    await fx.recordServerErrors(60, start)
    await runAdminWatch(fx.bindings, { trigger: 'cron', now: start })
    const list = await fx.api<CursorPage<IncidentDto>>('GET', '/admin/monitoring/incidents')
    const seen = await fx.api<{ unseenCount: number }>('POST', '/admin/monitoring/incidents/seen', {
      ids: list.data.items.map((item) => item.id)
    })
    expect(seen.data.unseenCount).toBe(0)

    await runAdminWatch(fx.bindings, {
      trigger: 'cron',
      now: new Date(start.getTime() + 12 * MINUTE)
    })
    expect(fx.adminInbox()).toHaveLength(0)
  })

  it('hanya berjalan sekali per jendela jadwal dan tidak mengirim email saat dicek manual', async () => {
    const start = new Date()
    await fx.recordServerErrors(60, new Date(start.getTime() - MINUTE))
    const first = await runAdminWatch(fx.bindings, { trigger: 'cron', now: start })
    const second = await runAdminWatch(fx.bindings, { trigger: 'cron', now: start })
    expect(first.runId).not.toBeNull()
    expect(second.runId).toBeNull()

    await fx.db
      .update(platformIncidents)
      .set({ openedAt: new Date(start.getTime() - 60 * MINUTE) })
      .where(eq(platformIncidents.kind, 'system_api_errors'))
    const manual = await fx.api<{ emailsSent: number }>('POST', '/admin/monitoring/run', {})
    expect(manual).toMatchObject({ status: 200, data: { emailsSent: 0 } })
    expect(fx.adminInbox()).toHaveLength(0)
  })
})

describe('analisis dan penyelesaian masalah', () => {
  it('memakai penjelasan AI bila lolos pemeriksaan dan tetap jalan saat AI gagal', async () => {
    const start = new Date()
    await fx.recordServerErrors(12, start)
    const failing = await runAdminWatch(fx.bindings, {
      trigger: 'cron',
      now: start,
      deps: {
        generateLlm: async () => {
          throw new Error('model mati')
        }
      }
    })
    expect(failing).toMatchObject({ opened: 1, aiStatus: 'unavailable' })

    const recovered = await runAdminWatch(fx.bindings, {
      trigger: 'cron',
      now: new Date(start.getTime() + 5 * MINUTE),
      deps: {
        generateLlm: async () => ({
          text: JSON.stringify({
            summary: 'Dahulukan kegagalan server karena kasir ikut terhambat.',
            items: [
              {
                ref: 'M1',
                cause: 'Database kemungkinan sedang lambat',
                action: 'Buka log server dan cari kode tersebut'
              }
            ]
          }),
          modelId: 'model-uji',
          finishReason: 'stop',
          usedWebSearch: false,
          usage: { inputTokens: 100, outputTokens: 40, totalTokens: 140 }
        })
      }
    })
    expect(recovered.aiStatus).toBe('completed')
    const overview = await fx.api<MonitoringOverviewDto>('GET', '/admin/monitoring/overview')
    expect(overview.data.summary).toMatchObject({ source: 'ai' })
    expect(overview.data.incidents[0]).toMatchObject({
      analysisSource: 'ai',
      cause: 'Database kemungkinan sedang lambat'
    })
  })

  it('mendeteksi toko dengan banyak pembatalan lalu menutupnya setelah pulih', async () => {
    const start = new Date()
    const rows = Array.from({ length: 12 }, (_, index) => ({
      id: crypto.randomUUID(),
      workspaceId: fx.actors.workspaceId,
      receiptNo: `VOID-${index}`,
      paymentMethod: 'cash' as const,
      subtotalIdr: 10_000,
      totalIdr: 10_000,
      amountPaidIdr: 10_000,
      status: index < 7 ? ('voided' as const) : ('completed' as const),
      transactedAt: new Date(start.getTime() - 60 * MINUTE)
    }))
    for (const row of rows) await fx.db.insert(posTransactions).values(row)

    await runAdminWatch(fx.bindings, { trigger: 'cron', now: start })
    const [opened] = await fx.db
      .select()
      .from(platformIncidents)
      .where(eq(platformIncidents.kind, 'store_high_void'))
    expect(opened).toMatchObject({ severity: 'critical', workspaceId: fx.actors.workspaceId })

    await fx.db
      .update(posTransactions)
      .set({ status: 'completed' })
      .where(eq(posTransactions.workspaceId, fx.actors.workspaceId))
    await runAdminWatch(fx.bindings, {
      trigger: 'cron',
      now: new Date(start.getTime() + 30 * MINUTE)
    })
    const [closed] = await fx.db
      .select()
      .from(platformIncidents)
      .where(eq(platformIncidents.id, opened!.id))
    expect(closed!.status).toBe('resolved')
  })

  it('menandai masalah ditangani dan menghentikan emailnya', async () => {
    const start = new Date()
    await fx.recordServerErrors(60, start)
    await runAdminWatch(fx.bindings, { trigger: 'cron', now: start })
    const list = await fx.api<CursorPage<IncidentDto>>('GET', '/admin/monitoring/incidents')
    const target = list.data.items.find((item) => item.kind === 'system_api_errors')!
    const done = await fx.api('POST', `/admin/monitoring/incidents/${target.id}/acknowledge`, {
      note: 'Sedang diperbaiki'
    })
    expect(done).toMatchObject({ status: 200, data: { status: 'acknowledged' } })
    await runAdminWatch(fx.bindings, {
      trigger: 'cron',
      now: new Date(start.getTime() + 12 * MINUTE)
    })
    expect(fx.adminInbox()).toHaveLength(0)
    const receipts = await fx.db
      .select()
      .from(platformIncidentReceipts)
      .where(
        and(
          eq(platformIncidentReceipts.incidentId, target.id),
          eq(platformIncidentReceipts.userId, fx.adminId)
        )
      )
    expect(receipts[0]!.seenAt).not.toBeNull()
  })
})

describe('urutan daftar masalah', () => {
  it('mendahulukan masalah kritis di semua halaman daftar', async () => {
    const now = Date.now()
    const samples = [
      { severity: 'info', ageMinutes: 1 },
      { severity: 'critical', ageMinutes: 30 },
      { severity: 'warning', ageMinutes: 5 },
      { severity: 'critical', ageMinutes: 60 },
      { severity: 'warning', ageMinutes: 5 }
    ] as const
    await fx.db.insert(platformIncidents).values(
      samples.map((sample, index) => ({
        dedupKey: `urutan:${index}`,
        kind: 'system_api_errors' as const,
        scope: 'system' as const,
        severity: sample.severity,
        title: `Masalah ${index}`,
        summary: 'Contoh urutan',
        cause: 'Contoh penyebab',
        action: 'Contoh tindakan',
        openedAt: new Date(now - sample.ageMinutes * 60_000),
        lastDetectedAt: new Date(now)
      }))
    )

    const seen: string[] = []
    let cursor: string | null = null
    do {
      const suffix: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
      const page: { data: CursorPage<IncidentDto> } = await fx.api(
        'GET',
        `/admin/monitoring/incidents?view=active&limit=2${suffix}`
      )
      seen.push(...page.data.items.map((item) => item.severity))
      cursor = page.data.nextCursor
    } while (cursor)

    expect(seen).toEqual(['critical', 'critical', 'warning', 'warning', 'info'])
  })
})
