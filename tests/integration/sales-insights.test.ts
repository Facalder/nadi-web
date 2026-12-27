import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { createDbClient } from '@/server/db/client'
import {
  dailySalesRollups,
  posTransactionItems,
  posTransactions,
  workspaces
} from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Insights = {
  range: { from: string; to: string; today: string }
  daily: Array<{ date: string; revenueIdr: number; units: number }>
  comparison: {
    days: number
    currentIdr: number
    previousIdr: number
    currentUnits: number
    previousUnits: number
  }
  topMenus: Array<{
    productId: string
    name: string
    units: number
    revenueIdr: number
    grossProfitIdr: number | null
  }>
  hourly: Array<{ weekday: number; hour: number; transactions: number }>
  activeDays: number[]
  categories: string[]
  selectedMenu: { productId: string; name: string } | null
  lastSevenDaysRevenueIdr: number
  hasAnySales: boolean
}

beforeAll(prepareTestDatabase)

async function setup() {
  const store = await createStore()
  const db = createDbClient(testBindings.DB)
  const menu = async (name: string, category: string) =>
    (
      await store.owner<{ id: string }>('POST', '/catalog/products', {
        name,
        category,
        sellPriceIdr: 10000,
        stockQty: 500
      })
    ).data.id
  const coffee = await menu('Kopi Susu', 'Kopi')
  const bread = await menu('Roti Bakar', 'Camilan')
  const today = formatBusinessDate(new Date(), 'Asia/Jakarta')
  const rollup = (daysAgo: number, productId: string, revenue: number, cogs = 0) =>
    db.insert(dailySalesRollups).values({
      workspaceId: store.workspaceId,
      businessDate: addDaysToDateKey(today, -daysAgo),
      productId,
      unitsSold: revenue / 10000,
      netRevenueIdr: revenue,
      cogsIdr: cogs
    })
  const sale = async (
    at: string,
    productId: string,
    extra: Partial<typeof posTransactions.$inferInsert> = {}
  ) => {
    const id = crypto.randomUUID()
    await db.insert(posTransactions).values({
      id,
      workspaceId: store.workspaceId,
      receiptNo: `STR-${id.slice(0, 8)}`,
      paymentMethod: 'cash',
      subtotalIdr: 10000,
      totalIdr: 10000,
      amountPaidIdr: 10000,
      transactedAt: new Date(at),
      ...extra
    })
    await db.insert(posTransactionItems).values({
      workspaceId: store.workspaceId,
      transactionId: id,
      productId,
      productNameSnapshot: 'Menu',
      qty: 1,
      unitPriceIdr: 10000,
      unitCostIdr: 0,
      lineTotalIdr: 10000
    })
  }
  const read = (query: string) => store.owner<Insights>('GET', `/dashboard/insights?${query}`)
  return { ...store, db, coffee, bread, today, rollup, sale, read }
}

describe('insight penjualan', () => {
  it('mengisi hari kosong dengan nol dan menghitung tepat 7 tanggal', async () => {
    const store = await setup()
    await store.rollup(0, store.coffee, 30000, 9000)
    await store.rollup(6, store.coffee, 10000, 3000)
    await store.rollup(7, store.coffee, 990000)

    const { data } = await store.read('days=7')
    expect(data.daily.map((d) => d.date)).toEqual(
      [6, 5, 4, 3, 2, 1, 0].map((ago) => addDaysToDateKey(store.today, -ago))
    )
    expect(data.daily.map((d) => d.revenueIdr)).toEqual([10000, 0, 0, 0, 0, 0, 30000])
    expect(data.lastSevenDaysRevenueIdr).toBe(40000)
    expect(data.hasAnySales).toBe(true)
  })

  it('membandingkan hari yang sudah selesai dengan hari yang sama sebelumnya', async () => {
    const store = await setup()
    await store.rollup(0, store.coffee, 500000)
    await store.rollup(1, store.coffee, 20000)
    await store.rollup(7, store.coffee, 70000)
    await store.rollup(8, store.coffee, 10000)
    await store.rollup(13, store.coffee, 30000)

    const { data } = await store.read('days=7')
    expect(data.comparison).toEqual({
      days: 6,
      currentIdr: 20000,
      previousIdr: 40000,
      currentUnits: 2,
      previousUnits: 4
    })
  })

  it('menyaring menurut kategori dan menu tanpa menghilangkan pilihan menu lain', async () => {
    const store = await setup()
    await store.rollup(1, store.coffee, 40000, 10000)
    await store.rollup(1, store.bread, 20000)
    const yesterday = addDaysToDateKey(store.today, -1)
    await store.sale(`${yesterday}T03:00:00Z`, store.coffee)
    await store.sale(`${yesterday}T07:00:00Z`, store.bread)

    const all = (await store.read('days=7')).data
    expect(all.topMenus).toEqual([
      {
        productId: store.coffee,
        name: 'Kopi Susu',
        units: 4,
        revenueIdr: 40000,
        grossProfitIdr: 30000
      },
      {
        productId: store.bread,
        name: 'Roti Bakar',
        units: 2,
        revenueIdr: 20000,
        grossProfitIdr: null
      }
    ])
    expect(all.categories).toEqual(['Camilan', 'Kopi'])

    const byCategory = (await store.read('days=7&category=Camilan')).data
    expect(byCategory.daily.at(-2)?.revenueIdr).toBe(20000)
    expect(byCategory.topMenus.map((m) => m.productId)).toEqual([store.bread])
    expect(byCategory.hourly.map((h) => h.hour)).toEqual([14])
    expect(byCategory.lastSevenDaysRevenueIdr).toBe(60000)

    const byMenu = (await store.read(`days=7&productId=${store.coffee}`)).data
    expect(byMenu.daily.at(-2)?.revenueIdr).toBe(40000)
    expect(byMenu.hourly.map((h) => h.hour)).toEqual([10])
    expect(byMenu.topMenus).toHaveLength(2)
    expect(byMenu.selectedMenu).toEqual({ productId: store.coffee, name: 'Kopi Susu' })
  })

  it('memakai zona waktu toko dan hanya menghitung penjualan kasir yang selesai', async () => {
    const store = await setup()
    await store.db
      .update(workspaces)
      .set({ timezone: 'Asia/Makassar' })
      .where(eq(workspaces.id, store.workspaceId))
    const today = formatBusinessDate(new Date(), 'Asia/Makassar')
    const day = addDaysToDateKey(today, -2)
    await store.sale(`${addDaysToDateKey(day, -1)}T16:30:00Z`, store.coffee)
    await store.sale(`${day}T04:00:00Z`, store.coffee, { status: 'voided' })
    await store.sale(`${day}T04:00:00Z`, store.coffee, { entrySource: 'csv_import' })

    const { data } = await store.read(`from=${day}&to=${day}`)
    expect(data.range).toEqual({ from: day, to: day, today })
    expect(data.hourly).toEqual([
      { weekday: new Date(`${day}T12:00:00Z`).getUTCDay(), hour: 0, transactions: 1 }
    ])
    expect(data.activeDays.reduce((a, b) => a + b, 0)).toBe(1)
  })

  it('menolak rentang dan menu yang tidak sah serta akses tanpa izin', async () => {
    const store = await setup()
    const other = await setup()
    await other.rollup(1, other.coffee, 80000)
    const day = (ago: number) => addDaysToDateKey(store.today, -ago)

    expect((await store.read(`days=7&productId=${other.coffee}`)).status).toBe(404)
    expect((await store.read(`from=${store.today}&to=${day(1)}`)).status).toBe(422)
    expect((await store.read(`from=${day(92)}&to=${store.today}`)).status).toBe(422)
    expect((await store.read(`from=${store.today}`)).status).toBe(422)
    expect((await store.read('days=365')).status).toBe(422)
    expect((await store.read('days=7')).data.hasAnySales).toBe(false)

    const cashier = await createCashier(store)
    expect((await cashier('GET', '/dashboard/insights?days=7')).status).toBe(403)
  })
})
