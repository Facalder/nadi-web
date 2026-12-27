import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { aiActionProposals, stockCountTasks } from '@/server/db/schema'
import { generateAnomalousStockTasks } from '@/server/modules/hitl/hitl-field-check.service'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

type Submitted = { status: string; proposalId: string | null }

beforeAll(prepareTestDatabase)

async function createTask(workspaceId: string, productId: string, expectedQty: number) {
  const id = crypto.randomUUID()
  await createDbClient(testBindings.DB)
    .insert(stockCountTasks)
    .values({ id, workspaceId, productId, expectedQty, reason: 'Uji hitung stok' })
  return `/hitl/field-checks/${id}/submit`
}

async function setupStore() {
  const store = await createStore()
  const product = await store.owner<{ id: string }>('POST', '/catalog/products', {
    name: 'Roti',
    sellPriceIdr: 10000,
    stockQty: 50
  })
  return { ...store, productId: product.data.id }
}

function fieldProposals(workspaceId: string) {
  return createDbClient(testBindings.DB)
    .select({ payload: aiActionProposals.proposedPayloadJson })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.actionType, 'stock_adjustment_apply')
      )
    )
}

describe('hitung stok lapangan', () => {
  it('membandingkan hitungan dengan stok saat dikirim', async () => {
    const { owner, workspaceId, productId } = await setupStore()
    const path = await createTask(workspaceId, productId, 50)
    await owner('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      orderType: 'takeaway',
      amountPaidIdr: 100000,
      items: [{ productId, qty: 10 }]
    })

    const sent = await owner<Submitted>('POST', path, { countedQty: 40 })
    expect(sent.data).toMatchObject({ status: 'resolved', proposalId: null })
    expect(await fieldProposals(workspaceId)).toEqual([])
  })

  it('hanya menerima satu kiriman per tugas', async () => {
    const { owner, workspaceId, productId } = await setupStore()
    const path = await createTask(workspaceId, productId, 50)

    const results = await Promise.all([
      owner('POST', path, { countedQty: 48 }),
      owner('POST', path, { countedQty: 47 })
    ])
    expect(results.map((result) => result.status).sort()).toEqual([200, 409])
    expect(await fieldProposals(workspaceId)).toHaveLength(1)
  })

  it('tidak membuat tugas untuk menu beresep', async () => {
    const { owner, workspaceId, productId } = await setupStore()
    const flour = await owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Tepung',
      itemType: 'raw_material',
      unit: 'gram',
      sellPriceIdr: 0,
      stockQty: 1000
    })
    await owner('POST', '/catalog/products', {
      name: 'Donat',
      sellPriceIdr: 8000,
      stockQty: 9,
      ingredients: [{ ingredientId: flour.data.id, qtyRequired: 50 }]
    })

    const later = new Date(Date.now() + 30 * 86_400_000)
    await generateAnomalousStockTasks(createDbClient(testBindings.DB), workspaceId, later)
    const tasks = await createDbClient(testBindings.DB)
      .select({ productId: stockCountTasks.productId })
      .from(stockCountTasks)
      .where(eq(stockCountTasks.workspaceId, workspaceId))
    expect(tasks).toEqual([{ productId }])
  })
})
