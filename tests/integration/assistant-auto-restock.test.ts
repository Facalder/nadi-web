import { beforeAll, describe, expect, it } from 'vitest'
import { handleScheduledCron } from '@/server/modules/hitl/hitl-cron.service'
import { aiActionProposals } from '@/server/db/schema'
import {
  allowAutoRestock,
  createLowStockItem,
  createSupplier,
  database,
  listAssistantOrders,
  listProposals,
  scan
} from '../support/assistant-fixture'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('Belanja stok otomatis', () => {
  it('membuat pesanan kecil sendiri dan tidak menggandakannya', async () => {
    const store = await createStore()
    const supplierId = await createSupplier(store)
    await createLowStockItem(store, { name: 'Susu Segar', supplierId })
    await allowAutoRestock(store)

    await scan(store.workspaceId)
    await scan(store.workspaceId)

    const orders = await listAssistantOrders(store.workspaceId)
    expect(orders).toHaveLength(1)
    expect(orders[0]).toMatchObject({ status: 'issued', supplierId, approvedBy: null })
    const proposals = await listProposals(store)
    expect(proposals).toHaveLength(1)
    expect(proposals[0]).toMatchObject({ status: 'executed', decidedBy: null })
  })

  it('menunggu persetujuan selama pemilik belum mengizinkan', async () => {
    const store = await createStore()
    const supplierId = await createSupplier(store, 'Toko Gula')
    await createLowStockItem(store, { name: 'Gula Aren', supplierId })

    await scan(store.workspaceId)

    expect(await listAssistantOrders(store.workspaceId)).toHaveLength(0)
    const [proposal] = await listProposals(store, 'pending_approval')
    expect(proposal.proposedPayload).toMatchObject({
      supplierName: 'Toko Gula',
      items: [{ productName: 'Gula Aren', unitCostIdr: 2000 }]
    })
    expect(proposal.rationaleSummary).toContain('Sisa 2')
  })

  it('meminta izin bila lewat batas atau penjualannya belum 14 hari', async () => {
    const store = await createStore()
    const supplierId = await createSupplier(store)
    await createLowStockItem(store, { name: 'Biji Kopi', unitCostIdr: 20000, supplierId })
    await createLowStockItem(store, { name: 'Cup Kertas', supplierId, salesDays: 5 })
    await allowAutoRestock(store)

    await scan(store.workspaceId)

    expect(await listAssistantOrders(store.workspaceId)).toHaveLength(0)
    const reasons = (await listProposals(store, 'pending_approval')).map((p) => p.rationaleSummary)
    expect(reasons).toHaveLength(2)
    expect(reasons.join(' ')).toContain('di atas batas per pesanan')
    expect(reasons.join(' ')).toContain('belum 14 hari')
  })

  it('tidak menebak pemasok untuk barang yang belum pernah dibeli', async () => {
    const store = await createStore()
    await createSupplier(store)
    await createLowStockItem(store, { name: 'Sirup Pandan' })
    await allowAutoRestock(store)

    await scan(store.workspaceId)

    expect(await listProposals(store)).toHaveLength(0)
    const insights = await store.owner<{ items: Array<{ summaryText: string }> }>(
      'GET',
      '/hitl/insights'
    )
    expect(insights.data.items.map((item) => item.summaryText).join(' ')).toContain('Sirup Pandan')
  })
})

describe('Penjagaan belanja otomatis', () => {
  it('menjaga batas harian saat dua pemeriksaan berjalan bersamaan', async () => {
    const store = await createStore()
    const supplierId = await createSupplier(store)
    await createLowStockItem(store, { name: 'Susu A', unitCostIdr: 5000, supplierId })
    await createLowStockItem(store, { name: 'Susu B', unitCostIdr: 5000, supplierId })
    await allowAutoRestock(store, { autoRestockDailyMaxIdr: 500_000 })

    await Promise.all([scan(store.workspaceId), scan(store.workspaceId)])

    expect(await listAssistantOrders(store.workspaceId)).toHaveLength(1)
    expect(await listProposals(store, 'pending_approval')).toHaveLength(1)
  })

  it('tidak memesan apa pun selagi asisten dihentikan', async () => {
    const store = await createStore()
    const supplierId = await createSupplier(store)
    await createLowStockItem(store, { name: 'Teh Celup', supplierId })
    await allowAutoRestock(store)
    await store.owner('POST', '/governance/kill-switch', { reason: 'Cek dulu' })

    await expect(scan(store.workspaceId)).resolves.toMatchObject({
      run: { status: 'halted_kill_switch' }
    })

    expect(await listAssistantOrders(store.workspaceId)).toHaveLength(0)
  })

  it('mengedaluwarsakan ratusan saran sekaligus tanpa gagal', async () => {
    const store = await createStore()
    await scan(store.workspaceId)
    const runs = await store.owner<{ items: Array<{ id: string }> }>('GET', '/hitl/runs')
    const runId = runs.data.items[0].id
    for (let index = 0; index < 100; index += 1) {
      await database()
        .insert(aiActionProposals)
        .values({
          workspaceId: store.workspaceId,
          runId,
          riskTier: 2,
          actionType: 'po_issue',
          status: 'pending_approval',
          dedupeKey: `lama:${index}`,
          title: 'Saran lama',
          rationaleSummary: 'Uji kedaluwarsa',
          maskedEvidenceRefsJson: '[]',
          proposedPayloadJson: '{}',
          expiresAt: new Date(Date.now() - 60_000)
        })
    }

    const result = await handleScheduledCron('30 * * * *', testBindings as never)

    expect(result.expiredProposalsCount).toBe(100)
  })
})
