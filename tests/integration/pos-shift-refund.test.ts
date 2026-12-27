import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { auditLogs, posShifts, posTransactions, products } from '@/server/db/schema'
import { commitCheckout } from '@/server/modules/pos/pos-stock.service'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

type Shift = { id: string; status: string; expectedCashIdr: number | null }

beforeAll(prepareTestDatabase)

async function setup() {
  const store = await createStore()
  const menu = await store.owner<{ id: string }>('POST', '/catalog/products', {
    name: 'Es Teh',
    sellPriceIdr: 10000,
    stockQty: 20
  })
  const openShift = async (openingCashIdr: number) =>
    (await store.owner<Shift>('POST', '/pos/shifts/open', { openingCashIdr })).data.id
  const closeShift = (id: string, actualCashIdr: number) =>
    store.owner<Shift>('POST', `/pos/shifts/${id}/close`, { actualCashIdr })
  const sell = async (paymentMethod: 'cash' | 'qris' = 'cash') =>
    (
      await store.owner<{ id: string }>('POST', '/pos/transactions', {
        paymentMethod,
        amountPaidIdr: 10000,
        items: [{ productId: menu.data.id, qty: 1 }]
      })
    ).data.id
  const voidSale = (txId: string, extra: Record<string, unknown> = {}) =>
    store.owner('POST', `/pos/transactions/${txId}/void`, { reason: 'Salah pesanan', ...extra })
  const expectedCash = async (shiftId: string) => {
    const list = await store.owner<{ items: Shift[] }>('GET', '/pos/shifts')
    return list.data.items.find((item) => item.id === shiftId)?.expectedCashIdr
  }
  return { ...store, menuId: menu.data.id, openShift, closeShift, sell, voidSale, expectedCash }
}

async function voidAudit(txId: string) {
  const rows = await createDbClient(testBindings.DB)
    .select({ diff: auditLogs.humanDiffJson })
    .from(auditLogs)
    .where(and(eq(auditLogs.entityId, txId), eq(auditLogs.action, 'pos_transaction_voided')))
  return JSON.parse(rows[0]?.diff ?? '{}') as Record<string, unknown>
}

describe('pengembalian uang saat transaksi dibatalkan', () => {
  it('tidak mengurangi dua kali saat shift asal masih terbuka', async () => {
    const store = await setup()
    const shiftId = await store.openShift(50000)
    const txId = await store.sell()
    await store.sell()
    expect((await store.voidSale(txId)).status).toBe(200)
    expect(await store.expectedCash(shiftId)).toBe(60000)
    expect((await store.closeShift(shiftId, 60000)).data.expectedCashIdr).toBe(60000)
  })

  it('mengurangi kas shift pembatal saat shift asal sudah ditutup', async () => {
    const store = await setup()
    const oldShift = await store.openShift(0)
    const txId = await store.sell()
    await store.closeShift(oldShift, 10000)
    const newShift = await store.openShift(50000)

    expect((await store.voidSale(txId)).status).toBe(200)
    expect(await store.expectedCash(newShift)).toBe(40000)
    expect(await store.expectedCash(oldShift)).toBe(10000)
    expect((await store.closeShift(newShift, 40000)).data.expectedCashIdr).toBe(40000)
    expect(await voidAudit(txId)).toMatchObject({ refundShiftId: newShift })
  })

  it('meminta konfirmasi bila tidak ada shift yang terbuka', async () => {
    const store = await setup()
    const oldShift = await store.openShift(0)
    const txId = await store.sell()
    const nonCashTx = await store.sell('qris')
    await store.closeShift(oldShift, 10000)

    const refused = await store.voidSale(txId)
    expect(refused.status).toBe(409)
    expect(refused.error?.code).toBe('REFUND_CONFIRMATION_REQUIRED')
    expect((await store.owner('GET', `/pos/transactions/${txId}`)).data.status).toBe('completed')

    expect((await store.voidSale(nonCashTx)).status).toBe(200)
    expect((await store.voidSale(txId, { refundOutsideDrawer: true })).status).toBe(200)
    expect(await voidAudit(txId)).toMatchObject({ refundOutsideDrawer: true })
  })
})

describe('penjualan bersamaan dengan tutup shift', () => {
  it('menolak menyimpan penjualan ke shift yang sudah tertutup', async () => {
    const store = await setup()
    const shiftId = await store.openShift(0)
    await store.closeShift(shiftId, 0)
    const db = createDbClient(testBindings.DB)
    const txId = crypto.randomUUID()
    const [shift] = await db
      .select({ cashierId: posShifts.openedBy })
      .from(posShifts)
      .where(eq(posShifts.id, shiftId))

    await expect(
      commitCheckout(db, [{ productId: store.menuId, qty: 1 }], {
        txId,
        workspaceId: store.workspaceId,
        shiftId,
        receiptNo: 'STR-UJI-000001',
        queueNumber: 1,
        cashierId: shift.cashierId as string,
        customerId: null,
        customerNameSnapshot: null,
        appliedPromoId: null,
        orderType: 'takeaway',
        tableLabel: null,
        fulfillmentStatus: 'completed',
        paymentMethod: 'cash',
        paymentReference: null,
        subtotalIdr: 10000,
        discountIdr: 0,
        serviceIdr: 0,
        taxIdr: 0,
        totalIdr: 10000,
        amountPaidIdr: 10000,
        changeIdr: 0,
        idempotencyKey: crypto.randomUUID(),
        notes: null,
        businessDate: '2026-12-27',
        items: [],
        stockDeductions: [],
        now: new Date()
      })
    ).rejects.toMatchObject({ code: 'SHIFT_NOT_OPEN' })

    expect(
      await db.select().from(posTransactions).where(eq(posTransactions.id, txId))
    ).toHaveLength(0)
    const [product] = await db
      .select({ stockQty: products.stockQty })
      .from(products)
      .where(eq(products.id, store.menuId))
    expect(product.stockQty).toBe(20)
  })
})
