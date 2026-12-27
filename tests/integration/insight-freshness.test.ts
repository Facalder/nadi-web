import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { aiAgentRuns, aiInsights } from '@/server/db/schema'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('catatan kondisi yang belum dibaca', () => {
  it('tidak menampilkan catatan yang sudah kedaluwarsa', async () => {
    const { owner, workspaceId } = await createStore()
    const db = createDbClient(testBindings.DB)
    const runId = crypto.randomUUID()
    await db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId,
      triggerType: 'manual',
      status: 'completed',
      modelId: 'uji',
      startedAt: new Date()
    })
    const day = 86_400_000
    const base = {
      workspaceId,
      runId,
      reportPeriod: 'daily' as const,
      insightType: 'business_health_pulse' as const,
      summaryText: 'Uji',
      metricsJson: '{}'
    }
    await db.insert(aiInsights).values([
      { ...base, title: 'Masih berlaku', validUntil: new Date(Date.now() + day) },
      { ...base, title: 'Tanpa batas', validUntil: null },
      { ...base, title: 'Sudah lewat', validUntil: new Date(Date.now() - day) }
    ])

    const list = await owner<{ items: Array<{ title: string }> }>(
      'GET',
      '/hitl/insights?unacknowledgedOnly=true&limit=10'
    )
    expect(list.data.items.map((item) => item.title).sort()).toEqual([
      'Masih berlaku',
      'Tanpa batas'
    ])
  })
})
