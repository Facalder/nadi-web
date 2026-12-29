import { describe, expect, it } from 'vitest'
import { detectIncidents } from '@/server/modules/monitoring/monitoring-detectors'
import { planIncidentSync } from '@/server/modules/monitoring/monitoring-sync'
import type { WatchSignals } from '@/server/modules/monitoring/monitoring.types'
import { makeIncident, makeSignals, minutesAgo, NOW } from '../support/watch-samples'

const STORE = { workspaceId: 'ws-1', workspaceName: 'Kopi Senja' }

describe('aturan deteksi masalah platform', () => {
  it('diam saat semua normal', () => {
    expect(detectIncidents(makeSignals())).toEqual([])
  })

  it('menandai toko bermasalah dengan tingkat yang dihitung kode', () => {
    const drafts = detectIncidents(
      makeSignals({
        stores: {
          withoutMenu: [{ ...STORE, createdAt: minutesAgo(5 * 24 * 60) }],
          voids: [
            { ...STORE, total: 10, voided: 6 },
            { workspaceId: 'ws-2', workspaceName: 'Roti Pagi', total: 40, voided: 4 }
          ],
          salesStopped: [
            { ...STORE, lastSaleDate: '2026-12-22', sellingDays: 6 },
            {
              workspaceId: 'ws-3',
              workspaceName: 'Sesekali',
              lastSaleDate: '2026-12-22',
              sellingDays: 1
            }
          ],
          aiRuns: [
            { ...STORE, failed: 3, completed: 1, lastFailedAt: 200, lastCompletedAt: 100 },
            {
              workspaceId: 'ws-2',
              workspaceName: 'Roti Pagi',
              failed: 5,
              completed: 1,
              lastFailedAt: 100,
              lastCompletedAt: 200
            }
          ],
          imports: [{ ...STORE, failed: 2, committed: 0 }]
        }
      })
    )
    expect(drafts.map((draft) => [draft.dedupKey, draft.severity])).toEqual([
      ['store_no_menu:ws-1', 'info'],
      ['store_high_void:ws-1', 'critical'],
      ['store_sales_stopped:ws-1', 'warning'],
      ['store_ai_failing:ws-1', 'warning'],
      ['store_import_failing:ws-1', 'info']
    ])
  })

  it('menandai gangguan sistem dan menahan antrean saat pemeliharaan', () => {
    const system: WatchSignals['system'] = {
      cronRuns: [
        { status: 'failed', startedAt: minutesAgo(0), errorCode: 'D1_ERROR' },
        { status: 'failed', startedAt: minutesAgo(5), errorCode: 'D1_ERROR' },
        { status: 'failed', startedAt: minutesAgo(40), errorCode: 'D1_ERROR' }
      ],
      errors: [
        {
          source: 'server_api',
          code: 'INTERNAL_ERROR',
          routePattern: '/api/v1/pos',
          recentCount: 60,
          hourCount: 80
        },
        {
          source: 'email_resend',
          code: 'RESEND_HTTP_429',
          routePattern: '/mail/resend',
          recentCount: 1,
          hourCount: 3
        }
      ],
      aiRuns: { completed: 2, failed: 4 },
      backlog: { stores: 4, oldestDueAt: minutesAgo(90).getTime() }
    }
    const kinds = detectIncidents(makeSignals({ system })).map((draft) => draft.kind)
    expect(kinds).toEqual([
      'system_cron_failed',
      'system_cron_gap',
      'system_api_errors',
      'system_email_failing',
      'system_ai_failing',
      'system_scan_backlog'
    ])
    const duringMaintenance = detectIncidents(makeSignals({ system, maintenanceActive: true }))
    expect(duringMaintenance.map((draft) => draft.kind)).not.toContain('system_scan_backlog')
  })

  it('menandai lonjakan token hanya bila jumlahnya berarti', () => {
    const spike = detectIncidents(
      makeSignals({ tokens: { last24h: 900_000, previous7d: 700_000 } })
    )
    expect(spike.map((draft) => draft.kind)).toEqual(['system_token_spike'])
    expect(detectIncidents(makeSignals({ tokens: { last24h: 9_000, previous7d: 7_000 } }))).toEqual(
      []
    )
  })
})

describe('sinkronisasi masalah', () => {
  const [draft] = detectIncidents(
    makeSignals({
      stores: {
        withoutMenu: [],
        voids: [{ ...STORE, total: 10, voided: 6 }],
        salesStopped: [],
        aiRuns: [],
        imports: []
      }
    })
  )

  it('membuat, menaikkan tingkat, dan membuka ulang tanpa menggandakan', () => {
    const base = { slowEvaluated: true, now: NOW }
    const fresh = planIncidentSync({ ...base, drafts: [draft!], active: [], recentlyResolved: [] })
    expect(fresh.inserts).toHaveLength(1)

    const raised = planIncidentSync({
      ...base,
      drafts: [draft!],
      active: [makeIncident()],
      recentlyResolved: []
    })
    expect(raised.escalations.map((item) => item.id)).toEqual(['incident-1'])
    expect(raised.inserts).toHaveLength(0)

    const reopened = planIncidentSync({
      ...base,
      drafts: [draft!],
      active: [],
      recentlyResolved: [makeIncident({ severity: 'critical', status: 'resolved' })]
    })
    expect(reopened.reopens).toEqual([{ id: 'incident-1', draft, escalated: false }])
  })

  it('menutup masalah toko hanya setelah toko diperiksa ulang', () => {
    const params = { drafts: [], active: [makeIncident()], recentlyResolved: [], now: NOW }
    expect(planIncidentSync({ ...params, slowEvaluated: false }).resolvedIds).toEqual([])
    expect(planIncidentSync({ ...params, slowEvaluated: true }).resolvedIds).toEqual(['incident-1'])
  })

  it('menunggu 15 menit sebelum menutup gangguan sistem', () => {
    const incident = makeIncident({
      kind: 'system_api_errors',
      dedupKey: 'system_api_errors:platform'
    })
    const params = { drafts: [], recentlyResolved: [], slowEvaluated: true, now: NOW }
    expect(planIncidentSync({ ...params, active: [incident] }).resolvedIds).toEqual([])
    const quiet = { ...incident, lastDetectedAt: minutesAgo(15) }
    expect(planIncidentSync({ ...params, active: [quiet] }).resolvedIds).toEqual(['incident-1'])
  })
})
