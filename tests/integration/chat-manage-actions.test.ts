import { beforeAll, describe, expect, it } from 'vitest'
import { decodeChatQuestions } from '@/shared/chat-question'
import { sendChatMessage } from '@/server/modules/chat/chat.service'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

type Store = Awaited<ReturnType<typeof createStore>>
type Actor = Parameters<typeof sendChatMessage>[0]

async function buildActor(store: Store): Promise<Actor> {
  const me = await store.owner<{
    user: { id: string; email: string; name: string; role: 'user' }
    activeWorkspace: { workspaceId: string }
  }>('GET', '/auth/me')
  return {
    userId: me.data.user.id,
    email: me.data.user.email,
    name: me.data.user.name,
    emailVerified: true,
    role: me.data.user.role,
    mustChangePassword: false,
    provisionedBy: null,
    sessionId: 'test-session',
    sessionToken: 'test-token',
    sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    activeWorkspaceId: me.data.activeWorkspace.workspaceId,
    workspace: me.data.activeWorkspace as never
  }
}

async function proposeAndApprove(store: Store, actor: Actor, action: Record<string, unknown>) {
  const turn = await sendChatMessage(actor, { message: 'Tolong kerjakan' }, testBindings, {
    generateLlm: async () => ({
      modelId: 'test-model',
      usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      text: JSON.stringify({ reply: 'Siap.', followups: [], action })
    })
  })
  const proposal = turn.assistantMessage.proposal
  expect(proposal, turn.assistantMessage.content).toBeTruthy()
  const decided = await store.owner<{ status: string }>(
    'POST',
    `/hitl/proposals/${proposal!.id}/decide`,
    { decision: 'approve' }
  )
  expect(decided.status, JSON.stringify(decided)).toBe(200)
  expect(decided.data.status).toBe('executed')
}

describe('Asisten mengelola data toko lewat persetujuan', () => {
  it('membuka dan menutup shift, lalu mengelola kategori dan grup opsi', async () => {
    const store = await createStore('Kedai Operasional')
    const actor = await buildActor(store)
    const shiftStatuses = async () =>
      (
        await store.owner<{ items: Array<{ status: string }> }>('GET', '/pos/shifts')
      ).data.items.map((item) => item.status)
    const categoryNames = async () =>
      (await store.owner<Array<{ name: string }>>('GET', '/catalog/categories')).data.map(
        (item) => item.name
      )

    await proposeAndApprove(store, actor, {
      kind: 'operate',
      operation: 'shift_open',
      openingCashIdr: 50000
    })
    expect(await shiftStatuses()).toEqual(['open'])
    await proposeAndApprove(store, actor, { kind: 'operate', operation: 'shift_close' })
    expect(await shiftStatuses()).toEqual(['closed'])

    await proposeAndApprove(store, actor, {
      kind: 'operate',
      operation: 'category_create',
      name: 'Camilan Sore'
    })
    expect(await categoryNames()).toContain('Camilan Sore')
    await proposeAndApprove(store, actor, {
      kind: 'operate',
      operation: 'category_rename',
      target: 'Camilan Sore',
      name: 'Camilan Malam'
    })
    expect(await categoryNames()).toContain('Camilan Malam')
    await proposeAndApprove(store, actor, {
      kind: 'operate',
      operation: 'category_delete',
      target: 'Camilan Malam'
    })
    expect(await categoryNames()).not.toContain('Camilan Malam')

    await proposeAndApprove(store, actor, {
      kind: 'operate',
      operation: 'option_group_create',
      name: 'Level Gula',
      options: [{ name: 'Normal', priceDeltaIdr: 0 }]
    })
    await proposeAndApprove(store, actor, {
      kind: 'operate',
      operation: 'option_group_delete',
      target: 'Level Gula'
    })
  })
})

describe('Asisten mengelola belanja stok dan data lama lewat persetujuan', () => {
  it('mengirim lalu menerima belanja stok sehingga stok dan kas berubah', async () => {
    const store = await createStore('Kedai Belanja')
    const actor = await buildActor(store)
    const supplier = await store.owner<{ id: string }>('POST', '/catalog/suppliers', {
      name: 'Sumber Jaya'
    })
    const product = await store.owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Teh Botol',
      sellPriceIdr: 8000,
      stockQty: 5
    })
    const order = await store.owner('POST', '/catalog/purchase-orders', {
      supplierId: supplier.data.id,
      items: [{ productId: product.data.id, qtyOrdered: 10, unitCostIdr: 4000 }]
    })
    expect(order.status, JSON.stringify(order)).toBeLessThan(300)

    for (const operation of ['po_issue', 'po_receive']) {
      await proposeAndApprove(store, actor, {
        kind: 'operate',
        operation,
        target: 'Sumber Jaya'
      })
    }
    const products = await store.owner<{ items: Array<{ id: string; stockQty: number }> }>(
      'GET',
      '/catalog/products'
    )
    expect(products.data.items.find((item) => item.id === product.data.id)?.stockQty).toBe(15)
    const cashflow = await store.owner<{ items: Array<{ amountIdr: number }> }>(
      'GET',
      '/pos/cashflow'
    )
    expect(cashflow.data.items.map((item) => item.amountIdr)).toContain(40000)
  })

  it('mengubah lalu menghapus pemasok dan agenda', async () => {
    const store = await createStore('Kedai Ubah Data')
    const actor = await buildActor(store)
    const created = await store.owner('POST', '/catalog/suppliers', { name: 'Sumber Jaya' })
    expect(created.status, JSON.stringify(created)).toBeLessThan(300)
    const supplierNames = async () =>
      (
        await store.owner<{ items: Array<{ name: string }> }>('GET', '/catalog/suppliers')
      ).data.items.map((item) => item.name)

    await proposeAndApprove(store, actor, {
      kind: 'change_record',
      entity: 'supplier',
      operation: 'update',
      target: 'Sumber Jaya',
      changes: { leadTimeDays: 5, name: 'Sumber Makmur' }
    })
    expect(await supplierNames()).toEqual(['Sumber Makmur'])
    await proposeAndApprove(store, actor, {
      kind: 'change_record',
      entity: 'supplier',
      operation: 'delete',
      target: 'Sumber Makmur'
    })
    expect(await supplierNames()).toEqual([])

    await proposeAndApprove(store, actor, {
      kind: 'create_calendar_event',
      eventDate: '2027-01-15',
      title: 'Bazar kampus'
    })
    await proposeAndApprove(store, actor, {
      kind: 'change_record',
      entity: 'calendar',
      operation: 'delete',
      target: 'Bazar kampus'
    })
  })
})

describe('Asisten mencatat pesanan pelanggan lewat persetujuan', () => {
  it('memasukkan pesanan ke antrean dapur dan bertanya saat konteks kurang', async () => {
    const store = await createStore('Soto Uji')
    const actor = await buildActor(store)
    await store.owner('POST', '/catalog/products', {
      name: 'Soto Ayam',
      sellPriceIdr: 15000,
      stockQty: 10,
      requiresKitchen: true
    })
    const order = {
      kind: 'sales_order',
      items: [{ productName: 'Soto Ayam', qty: 2 }],
      paymentMethod: 'qris'
    }

    await proposeAndApprove(store, actor, order)
    const feed = await store.owner('GET', '/pos/kitchen')
    expect(JSON.stringify(feed.data)).toContain('Soto Ayam')

    const asked = await sendChatMessage(actor, { message: 'Buat pesanan' }, testBindings, {
      generateLlm: async () => ({
        modelId: 'test-model',
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        text: JSON.stringify({
          reply: 'Saya perlu satu hal lagi.',
          questions: [{ question: 'Bayarnya pakai apa?', options: ['QRIS', 'Tunai'] }],
          action: null
        })
      })
    })
    expect(asked.assistantMessage.proposal).toBeFalsy()
    expect(decodeChatQuestions(asked.assistantMessage.followups)).toHaveLength(1)
  })
})

describe('Alur otomatis versi pengingat', () => {
  it('hanya mengingatkan tanpa membuka shift', async () => {
    const store = await createStore('Kedai Pengingat')
    const workflow = await store.owner<{ id: string }>('POST', '/chat/workflows', {
      name: 'Ingatkan buka shift',
      description: 'Pengingat pagi',
      triggerType: 'daily_morning',
      actionType: 'open_shift',
      actionConfig: {
        outputChannel: 'notification',
        notificationSeverity: 'info',
        executionMode: 'remind'
      }
    })
    const run = await store.owner<{ summary: string }>(
      'POST',
      `/chat/workflows/${workflow.data.id}/run`
    )
    expect(run.data.summary, JSON.stringify(run)).toContain('Pengingat')
    const shifts = await store.owner<{ items: unknown[] }>('GET', '/pos/shifts')
    expect(shifts.data.items).toHaveLength(0)
  })
})
