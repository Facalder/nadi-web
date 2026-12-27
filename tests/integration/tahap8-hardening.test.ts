import { and, eq, isNull } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { auditLogs, customers, posShifts, products } from '@/server/db/schema'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  send,
  testBindings
} from '../support/store-fixture'

beforeAll(prepareTestDatabase)

function sendWithBindings(
  app: ReturnType<typeof createApiApp>,
  method: 'GET' | 'POST',
  path: string,
  options: {
    body?: unknown
    cookie?: string
    ip?: string
    bindings?: Record<string, unknown>
  }
) {
  return Promise.resolve(
    app.request(
      `http://localhost:3000/api/v1${path}`,
      {
        method,
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          'sec-fetch-site': 'same-origin',
          ...(options.cookie ? { cookie: options.cookie } : {}),
          ...(options.ip ? { 'cf-connecting-ip': options.ip } : {})
        },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) })
      },
      options.bindings ?? testBindings
    )
  )
}

describe('Tahap 8: penguatan rate limit, shift, email sandi, dan query server', () => {
  it('membagi penghitung rate limit login lintas instance Worker lewat KV', async () => {
    const sharedIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`
    const limitedBindings = {
      ...testBindings,
      RATE_LIMIT_DRIVER: 'cloudflare-kv',
      AUTH_RATE_LIMIT_PER_MIN: '2'
    }
    const email = `rl-shared-${crypto.randomUUID().slice(0, 8)}@nadi.test`

    const first = await sendWithBindings(createApiApp(), 'POST', '/auth/sign-in/email', {
      body: { email, password: 'WrongPassword123!' },
      ip: sharedIp,
      bindings: limitedBindings
    })
    const second = await sendWithBindings(createApiApp(), 'POST', '/auth/sign-in/email', {
      body: { email, password: 'WrongPassword123!' },
      ip: sharedIp,
      bindings: limitedBindings
    })
    const third = await sendWithBindings(createApiApp(), 'POST', '/auth/sign-in/email', {
      body: { email, password: 'WrongPassword123!' },
      ip: sharedIp,
      bindings: limitedBindings
    })

    expect(first.status).toBe(401)
    expect(second.status).toBe(401)
    expect(third.status).toBe(429)
  })

  it('menghitung batas pengguna yang sudah masuk per akun, bukan per IP', async () => {
    const storeA = await createStore('Kedai Limit A')
    const storeB = await createStore('Kedai Limit B')
    const sharedIp = `203.0.113.${Math.floor(Math.random() * 200) + 10}`
    const otherIp = `203.0.113.${Math.floor(Math.random() * 40) + 211}`
    const limitedBindings = {
      ...testBindings,
      RATE_LIMIT_DRIVER: 'cloudflare-kv',
      API_RATE_LIMIT_PER_MIN: '2'
    }

    const a1 = await sendWithBindings(createApiApp(), 'GET', '/dashboard/today', {
      cookie: storeA.cookie,
      ip: sharedIp,
      bindings: limitedBindings
    })
    const a2 = await sendWithBindings(createApiApp(), 'GET', '/dashboard/today', {
      cookie: storeA.cookie,
      ip: otherIp,
      bindings: limitedBindings
    })
    const a3 = await sendWithBindings(createApiApp(), 'GET', '/dashboard/today', {
      cookie: storeA.cookie,
      ip: otherIp,
      bindings: limitedBindings
    })
    const b1 = await sendWithBindings(createApiApp(), 'GET', '/dashboard/today', {
      cookie: storeB.cookie,
      ip: sharedIp,
      bindings: limitedBindings
    })

    expect(a1.status).toBe(200)
    expect(a2.status).toBe(200)
    expect(a3.status).toBe(429)
    expect(b1.status).toBe(200)
  })
})

describe('Tahap 8: shift unik, email ganti sandi, dan query server >100 data', () => {
  it('menjaga satu shift terbuka per kasir dan menolak tutup shift ganda bersamaan', async () => {
    const store = await createStore('Kedai Shift')
    const opened = await Promise.all([
      store.owner<{ id: string }>('POST', '/pos/shifts/open', { openingCashIdr: 100000 }),
      store.owner<{ id: string }>('POST', '/pos/shifts/open', { openingCashIdr: 100000 })
    ])
    expect(opened.map((res) => res.status).sort()).toEqual([201, 409])
    const shiftId = opened.find((res) => res.status === 201)?.data.id
    expect(shiftId).toBeTruthy()

    const db = createDbClient(testBindings.DB)
    const openRows = await db
      .select({ id: posShifts.id })
      .from(posShifts)
      .where(
        and(
          eq(posShifts.workspaceId, store.workspaceId),
          eq(posShifts.status, 'open'),
          isNull(posShifts.deletedAt)
        )
      )
    expect(openRows).toHaveLength(1)

    const closed = await Promise.all([
      store.owner('POST', `/pos/shifts/${shiftId}/close`, { actualCashIdr: 100000 }),
      store.owner('POST', `/pos/shifts/${shiftId}/close`, { actualCashIdr: 100000 })
    ])
    expect(closed.map((res) => res.status).sort()).toEqual([200, 409])

    const closeAudits = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.workspaceId, store.workspaceId),
          eq(auditLogs.action, 'pos_shift_closed'),
          eq(auditLogs.entityId, shiftId!)
        )
      )
    expect(closeAudits).toHaveLength(1)
  })

  it('mengirim email pemberitahuan saat kata sandi diganti', async () => {
    const store = await createStore('Kedai Sandi')
    clearTestEmailOutbox()

    const changed = await send(
      'POST',
      '/auth/change-password',
      {
        currentPassword: 'OwnerPassword123!',
        newPassword: 'NewOwnerPassword456!',
        revokeOtherSessions: false
      },
      store.cookie
    )
    expect(changed.status).toBe(200)
    const ownerEmails = getTestEmailOutbox().filter((msg) => msg.to === store.email)
    expect(ownerEmails.some((msg) => msg.subject.toLowerCase().includes('kata sandi'))).toBe(true)

    clearTestEmailOutbox()
    await createCashier(store)
    const cashierEmails = getTestEmailOutbox().filter((msg) =>
      msg.subject.toLowerCase().includes('kata sandi')
    )
    expect(cashierEmails.length).toBeGreaterThanOrEqual(1)
  })
})

describe('Tahap 8: query server stok tipis dan pencarian pelanggan melewati 100 baris', () => {
  it('menghitung stok tipis dan mencari pelanggan kasir di server melewati 100 baris', async () => {
    const store = await createStore('Kedai Ratusan')
    const db = createDbClient(testBindings.DB)
    const baseTime = Date.now() - 200_000

    for (let i = 0; i < 105; i += 1) {
      const isOldLow = i < 5
      await db.insert(products).values({
        id: crypto.randomUUID(),
        workspaceId: store.workspaceId,
        name: isOldLow ? `Bahan Tipis ${i + 1}` : `Menu Aman ${i + 1}`,
        category: 'Umum',
        itemType: 'finished_good',
        unit: 'pcs',
        sellPriceIdr: 15000,
        costPriceIdr: 5000,
        stockQty: isOldLow ? 2 : 50,
        minStockThreshold: 5,
        isActive: true,
        createdAt: new Date(baseTime + i * 1000),
        updatedAt: new Date(baseTime + i * 1000)
      })
    }

    const today = await store.owner<{ lowStockCount: number | null }>('GET', '/dashboard/today')
    expect(today.status).toBe(200)
    expect(today.data.lowStockCount).toBe(5)

    const lowList = await store.owner<{ items: Array<{ name: string }> }>(
      'GET',
      '/catalog/products?activeOnly=true&lowStockOnly=true&limit=20'
    )
    expect(lowList.status).toBe(200)
    expect(lowList.data.items).toHaveLength(5)

    for (let i = 0; i < 105; i += 1) {
      const isOldest = i === 0
      await db.insert(customers).values({
        id: crypto.randomUUID(),
        workspaceId: store.workspaceId,
        maskCode: `PLG-${String(i + 1).padStart(4, '0')}`,
        fullName: isOldest ? 'Zara Paling Lama' : `Pelanggan ${i + 1}`,
        phone: isOldest ? '081999888777' : `0811000${String(i).padStart(5, '0')}`,
        segmentTag: 'regular',
        createdAt: new Date(baseTime + i * 1000),
        updatedAt: new Date(baseTime + i * 1000)
      })
    }

    const byName = await store.owner<{ items: Array<{ fullName: string }> }>(
      'GET',
      '/customers?q=Zara&limit=20'
    )
    expect(byName.status).toBe(200)
    expect(byName.data.items.map((item) => item.fullName)).toContain('Zara Paling Lama')

    const byLocalPhone = await store.owner<{ items: Array<{ fullName: string }> }>(
      'GET',
      '/customers?q=%2B62819-9988-8777&limit=20'
    )
    expect(byLocalPhone.status).toBe(200)
    expect(byLocalPhone.data.items.map((item) => item.fullName)).toContain('Zara Paling Lama')

    const byLast4 = await store.owner<{ items: Array<{ fullName: string }> }>(
      'GET',
      '/customers?q=8777&limit=20'
    )
    expect(byLast4.status).toBe(200)
    expect(byLast4.data.items.map((item) => item.fullName)).toContain('Zara Paling Lama')
  })
})
