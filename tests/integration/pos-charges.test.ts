import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { dailySalesRollups } from '@/server/db/schema'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Transaction = {
  id: string
  tableLabel: string | null
  serviceIdr: number
  taxIdr: number
  totalIdr: number
  changeIdr: number
}

beforeAll(prepareTestDatabase)

describe('table, tax and service charge', () => {
  it('menagih layanan dan pajak, tetapi tidak memasukkannya ke omzet', async () => {
    const store = await createStore()
    const { owner, workspaceId } = store
    const saved = await owner('PATCH', '/workspaces/current', {
      taxRateBps: 1000,
      serviceRateBps: 500
    })
    expect(saved.status).toBe(200)
    const cashier = await createCashier(store)
    expect((await cashier('GET', '/pos/config')).data).toEqual({
      taxRateBps: 1000,
      serviceRateBps: 500
    })
    const menu = await owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Nasi Goreng',
      sellPriceIdr: 20000,
      stockQty: 10
    })
    const shift = await owner<{ id: string }>('POST', '/pos/shifts/open', { openingCashIdr: 0 })
    const order = {
      paymentMethod: 'cash',
      tableLabel: 'Meja 5',
      items: [{ productId: menu.data.id, qty: 1 }]
    }
    const short = await owner('POST', '/pos/transactions', {
      ...order,
      orderType: 'dine_in',
      amountPaidIdr: 20000
    })
    expect(short.status).toBe(400)
    const dineIn = await owner<Transaction>('POST', '/pos/transactions', {
      ...order,
      orderType: 'dine_in',
      amountPaidIdr: 25000
    })
    expect(dineIn.data).toMatchObject({
      tableLabel: '5',
      serviceIdr: 1000,
      taxIdr: 2100,
      totalIdr: 23100,
      changeIdr: 1900
    })
    const takeaway = await owner<Transaction>('POST', '/pos/transactions', {
      ...order,
      orderType: 'takeaway',
      amountPaidIdr: 22000
    })
    expect(takeaway.data).toMatchObject({ tableLabel: null, serviceIdr: 0, totalIdr: 22000 })

    const rollups = await createDbClient(testBindings.DB)
      .select({ net: dailySalesRollups.netRevenueIdr })
      .from(dailySalesRollups)
      .where(eq(dailySalesRollups.workspaceId, workspaceId))
    expect(rollups).toEqual([{ net: 40000 }])
    const closed = await owner<{ expectedCashIdr: number }>(
      'POST',
      `/pos/shifts/${shift.data.id}/close`,
      { actualCashIdr: 45100 }
    )
    expect(closed.data.expectedCashIdr).toBe(45100)

    const summary = await owner('GET', '/pos/cashflow/summary?period=today')
    expect(summary.data).toMatchObject({
      posSalesTotalIdr: 45100,
      posTaxIdr: 4100,
      netCashflowIdr: 45100,
      estimatedProfitIdr: 41000
    })
  })

  it('menolak tarif di luar batas dan perubahan oleh kasir', async () => {
    const store = await createStore()
    const cashier = await createCashier(store)
    const path = '/workspaces/current'
    expect((await store.owner('PATCH', path, { taxRateBps: 5000 })).status).toBe(422)
    expect((await cashier('PATCH', path, { taxRateBps: 0 })).status).toBe(403)
  })
})
