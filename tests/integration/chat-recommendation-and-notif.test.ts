import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('Rekomendasi alternatif otomatis dan state notifikasi persetujuan manual', () => {
  it('membuat rekomendasi promo alternatif baru bila rekomendasi sebelumnya sudah ada', async () => {
    const store = await createStore('Kedai Promo Beragam')

    const first = await store.owner<{
      assistantMessage: { proposal: { id: string; title: string } | null }
    }>('POST', '/chat/messages', {
      message: 'Buatkan promo diskon minggu ini'
    })
    expect(first.status).toBe(201)
    expect(first.data.assistantMessage.proposal?.title).toBeTruthy()

    const second = await store.owner<{
      assistantMessage: { proposal: { id: string; title: string } | null }
    }>('POST', '/chat/messages', {
      message: 'Buatkan promo diskon minggu ini'
    })
    expect(second.status).toBe(201)
    expect(second.data.assistantMessage.proposal?.title).toBeTruthy()
    expect(second.data.assistantMessage.proposal?.id).not.toBe(
      first.data.assistantMessage.proposal?.id
    )
    expect(second.data.assistantMessage.proposal?.title).not.toBe(
      first.data.assistantMessage.proposal?.title
    )
  })

  it('menjaga notifikasi hitl.proposals_pending tetap belum dibaca sampai proposal diputuskan manual', async () => {
    const store = await createStore('Kedai Notif Persetujuan')

    const scan = await store.owner<{ approvalsCreated: number }>('POST', '/hitl/scan', {
      force: true
    })
    expect(scan.status).toBe(201)
    expect(scan.data.approvalsCreated).toBeGreaterThan(0)

    const beforeReadAll = await store.owner<{
      items: Array<{ id: string; eventKey: string; readAt: string | null }>
      unreadCount: number
    }>('GET', '/notifications')
    expect(beforeReadAll.status).toBe(200)
    const approvalNotif = beforeReadAll.data.items.find(
      (item) => item.eventKey === 'hitl.proposals_pending'
    )
    expect(approvalNotif).toBeDefined()
    expect(approvalNotif?.readAt).toBeNull()
    expect(approvalNotif).toMatchObject({ requiresAction: true })

    const readOne = await store.owner<{ read: boolean }>(
      'PATCH',
      `/notifications/${approvalNotif!.id}/read`
    )
    expect(readOne.status).toBe(200)
    expect(readOne.data.read).toBe(false)

    const readAll = await store.owner<{ readAll: boolean }>('POST', '/notifications/read-all')
    expect(readAll.status).toBe(200)

    const afterReadAll = await store.owner<{
      items: Array<{ id: string; eventKey: string; readAt: string | null }>
      unreadCount: number
    }>('GET', '/notifications')
    const stillUnread = afterReadAll.data.items.find((item) => item.id === approvalNotif!.id)
    expect(stillUnread?.readAt).toBeNull()
    expect(afterReadAll.data.unreadCount).toBeGreaterThan(0)

    const proposalsRes = await store.owner<{ items: Array<{ id: string; status: string }> }>(
      'GET',
      '/hitl/proposals?status=pending_approval'
    )
    expect(proposalsRes.status).toBe(200)
    for (const proposal of proposalsRes.data.items) {
      const decided = await store.owner('POST', `/hitl/proposals/${proposal.id}/decide`, {
        decision: 'reject',
        decisionNote: 'Ditolak manual pada pengujian'
      })
      expect(decided.status).toBe(200)
    }

    const afterManualDecision = await store.owner<{
      items: Array<{ id: string; readAt: string | null }>
    }>('GET', '/notifications')
    const syncedNotif = afterManualDecision.data.items.find((item) => item.id === approvalNotif!.id)
    expect(syncedNotif?.readAt).not.toBeNull()
  })
})

describe('Sinkronisasi notifikasi pesanan dapur', () => {
  it('menandai notifikasi pesanan dapur terbaca otomatis saat pesanan diselesaikan', async () => {
    const store = await createStore('Kedai Sinkron Dapur')

    const prod = await store.owner<{ id: string }>('POST', '/catalog/products', {
      sku: 'KOP-DAPUR',
      name: 'Kopi Dapur',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      sellPriceIdr: 20000,
      costPriceIdr: 8000,
      stockQty: 20,
      minStockThreshold: 5,
      requiresKitchen: true
    })
    expect(prod.status).toBe(201)

    const shift = await store.owner<{ id: string }>('POST', '/pos/shifts/open', {
      openingCashIdr: 100000
    })
    expect(shift.status).toBe(201)

    const tx = await store.owner<{ id: string }>('POST', '/pos/transactions', {
      shiftId: shift.data.id,
      orderType: 'dine_in',
      paymentMethod: 'cash',
      amountPaidIdr: 20000,
      items: [{ productId: prod.data.id, qty: 1 }]
    })
    expect(tx.status).toBe(201)

    const beforeReady = await store.owner<{
      items: Array<{ id: string; eventKey: string; entityId: string | null; readAt: string | null }>
    }>('GET', '/notifications')
    const kitchenNotif = beforeReady.data.items.find(
      (item) => item.eventKey === 'pos.kitchen_order_created' && item.entityId === tx.data.id
    )
    expect(kitchenNotif).toBeDefined()
    expect(kitchenNotif?.readAt).toBeNull()

    const prep = await store.owner('PATCH', `/pos/kitchen/${tx.data.id}/status`, {
      fulfillmentStatus: 'preparing'
    })
    expect(prep.status).toBe(200)
    const ready = await store.owner('PATCH', `/pos/kitchen/${tx.data.id}/status`, {
      fulfillmentStatus: 'ready'
    })
    expect(ready.status).toBe(200)

    const afterReady = await store.owner<{
      items: Array<{ id: string; readAt: string | null }>
    }>('GET', '/notifications')
    const resolvedNotif = afterReady.data.items.find((item) => item.id === kitchenNotif!.id)
    expect(resolvedNotif?.readAt).not.toBeNull()
  })
})
