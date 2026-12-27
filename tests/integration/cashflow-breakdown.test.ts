import { beforeAll, describe, expect, it } from 'vitest'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { createDbClient } from '@/server/db/client'
import { cashflowEntries, posTransactions } from '@/server/db/schema'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Breakdown = {
  range: { from: string; to: string; today: string }
  granularity: 'day' | 'month'
  flow: Array<{ date: string; inflowIdr: number; outflowIdr: number }>
  expenseByCategory: Array<{ category: string; amountIdr: number }>
  salesByPaymentMethod: Array<{ paymentMethod: string; amountIdr: number; transactions: number }>
}

type Summary = {
  period: string
  posSalesTotalIdr: number
  expenseIdr: number
  totalInflowIdr: number
  totalOutflowIdr: number
}

beforeAll(prepareTestDatabase)

async function setup() {
  const store = await createStore()
  const db = createDbClient(testBindings.DB)
  const today = formatBusinessDate(new Date(), 'Asia/Jakarta')
  const day = (ago: number) => addDaysToDateKey(today, -ago)
  const at = (ago: number) => new Date(`${day(ago)}T01:00:00Z`)
  const sale = (ago: number, totalIdr: number, paymentMethod: 'cash' | 'qris' = 'cash') =>
    db.insert(posTransactions).values({
      workspaceId: store.workspaceId,
      receiptNo: `STR-${crypto.randomUUID().slice(0, 8)}`,
      paymentMethod,
      subtotalIdr: totalIdr,
      totalIdr,
      amountPaidIdr: totalIdr,
      transactedAt: at(ago)
    })
  const entry = (
    ago: number,
    amountIdr: number,
    category: 'bahan_baku' | 'gaji' | 'uncategorized' = 'bahan_baku',
    entryType: 'expense' | 'other_income' = 'expense'
  ) =>
    db.insert(cashflowEntries).values({
      workspaceId: store.workspaceId,
      entryType,
      category,
      description: 'Catatan uji',
      amountIdr,
      occurredAt: at(ago)
    })
  const read = (query: string) => store.owner<Breakdown>('GET', `/pos/cashflow/breakdown?${query}`)
  const summary = async (query: string) =>
    (await store.owner<Summary>('GET', `/pos/cashflow/summary?${query}`)).data
  return { ...store, today, day, sale, entry, read, summary }
}

async function seed() {
  const store = await setup()
  await store.sale(0, 50000)
  await store.sale(2, 30000, 'qris')
  await store.sale(20, 70000)
  await store.sale(200, 90000)
  await store.entry(0, 5000)
  await store.entry(2, 20000, 'gaji')
  await store.entry(2, 8000, 'uncategorized', 'other_income')
  await store.entry(40, 15000)
  return store
}

const total = <T>(rows: T[], pick: (row: T) => number) =>
  rows.reduce((sum, row) => sum + pick(row), 0)

describe('rincian arus kas', () => {
  it('cocok dengan ringkasan untuk setiap rentang', async () => {
    const store = await seed()
    for (const query of ['period=today', 'period=7d', 'period=30d', 'period=all']) {
      const { data } = await store.read(query)
      const summary = await store.summary(query)
      expect(total(data.flow, (row) => row.inflowIdr)).toBe(summary.totalInflowIdr)
      expect(total(data.flow, (row) => row.outflowIdr)).toBe(summary.totalOutflowIdr)
      expect(total(data.expenseByCategory, (row) => row.amountIdr)).toBe(summary.expenseIdr)
      expect(total(data.salesByPaymentMethod, (row) => row.amountIdr)).toBe(
        summary.posSalesTotalIdr
      )
    }
  })

  it('mengisi hari kosong dan meringkas rentang semua per bulan', async () => {
    const store = await seed()
    const week = (await store.read('period=7d')).data
    expect(week.granularity).toBe('day')
    expect(week.flow.map((row) => row.date)).toEqual([6, 5, 4, 3, 2, 1, 0].map(store.day))
    expect(week.flow.at(-3)).toEqual({ date: store.day(2), inflowIdr: 38000, outflowIdr: 20000 })
    expect(week.expenseByCategory).toEqual([
      { category: 'gaji', amountIdr: 20000 },
      { category: 'bahan_baku', amountIdr: 5000 }
    ])
    expect(week.salesByPaymentMethod).toEqual([
      { paymentMethod: 'cash', amountIdr: 50000, transactions: 1 },
      { paymentMethod: 'qris', amountIdr: 30000, transactions: 1 }
    ])

    const all = (await store.read('period=all')).data
    expect(all.granularity).toBe('month')
    expect(all.flow).toHaveLength(12)
    expect(all.flow.at(-1)?.date).toBe(`${store.today.slice(0, 7)}-01`)
  })

  it('menyaring grafik tanpa menghilangkan pilihan lain', async () => {
    const store = await seed()
    const byCategory = (await store.read('period=7d&category=gaji')).data
    expect(total(byCategory.flow, (row) => row.inflowIdr)).toBe(0)
    expect(total(byCategory.flow, (row) => row.outflowIdr)).toBe(20000)
    expect(byCategory.expenseByCategory).toHaveLength(2)

    const byMethod = (await store.read('period=7d&paymentMethod=qris')).data
    expect(total(byMethod.flow, (row) => row.inflowIdr)).toBe(30000)
    expect(total(byMethod.flow, (row) => row.outflowIdr)).toBe(0)
    expect(byMethod.salesByPaymentMethod).toHaveLength(2)
  })

  it('memakai tanggal pilihan sendiri untuk grafik dan ringkasan', async () => {
    const store = await seed()
    const query = `from=${store.day(45)}&to=${store.day(2)}`
    const { data } = await store.read(query)
    const summary = await store.summary(query)
    expect(data.range).toEqual({ from: store.day(45), to: store.day(2), today: store.today })
    expect(data.flow).toHaveLength(44)
    expect(summary).toMatchObject({
      period: 'custom',
      totalInflowIdr: 108000,
      totalOutflowIdr: 35000
    })
    expect(total(data.flow, (row) => row.inflowIdr)).toBe(108000)
    expect(total(data.flow, (row) => row.outflowIdr)).toBe(35000)
  })

  it('menolak rentang tidak sah, filter ganda, akses tanpa izin, dan data toko lain', async () => {
    const store = await seed()
    const other = await setup()
    expect((await other.read('period=all')).data.expenseByCategory).toEqual([])
    expect((await store.read(`from=${store.day(1)}&to=${store.day(2)}`)).status).toBe(422)
    expect((await store.read(`from=${store.day(366)}&to=${store.today}`)).status).toBe(422)
    expect((await store.read('category=gaji&paymentMethod=cash')).status).toBe(422)
    expect((await store.owner('GET', `/pos/cashflow/summary?from=${store.today}`)).status).toBe(422)

    const cashier = await createCashier(store)
    expect((await cashier('GET', '/pos/cashflow/breakdown')).status).toBe(403)
  })
})
