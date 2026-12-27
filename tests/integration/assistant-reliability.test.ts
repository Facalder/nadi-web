import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { customers } from '@/server/db/schema'
import { findDueCronWorkspaces } from '@/server/modules/hitl/hitl-scan-queries'
import {
  createLowStockItem,
  createSupplier,
  database,
  listAssistantOrders,
  listProposals,
  modelReplying,
  scan,
  type Store
} from '../support/assistant-fixture'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

async function createQuietCustomer(store: Store, fullName: string, phone: string) {
  const res = await store.owner<{ id: string }>('POST', '/customers', { fullName, phone })
  await database()
    .update(customers)
    .set({ lastTransactionAt: new Date(Date.now() - 30 * 86_400_000) })
    .where(eq(customers.id, res.data.id))
  return res.data.id
}

async function storeWithPendingRestock() {
  const store = await createStore()
  const supplierId = await createSupplier(store)
  const productId = await createLowStockItem(store, { name: 'Susu Segar', supplierId })
  await scan(store.workspaceId)
  const [proposal] = await listProposals(store, 'pending_approval')
  return { store, productId, proposal }
}

type Message = {
  id: string
  status: string
  customerName: string | null
  renderedMessage: string
  whatsappUrl: string | null
}

const listMessages = async (store: Store) =>
  (await store.owner<{ items: Message[] }>('GET', '/hitl/simulations')).data.items

beforeAll(prepareTestDatabase)

describe('Jadwal pemeriksaan', () => {
  it('memeriksa toko yang belum pernah diperiksa begitu datanya ada', async () => {
    const store = await createStore()
    await store.owner('PATCH', '/governance/policy', { autoRestockEnabled: true })
    await createLowStockItem(store, { name: 'Susu Segar' })

    const due = await findDueCronWorkspaces(database(), new Date(), 500)

    expect(due.map((row) => row.workspaceId)).toContain(store.workspaceId)
  })
})

describe('Persetujuan saran asisten', () => {
  it('menghasilkan satu pesanan saat disetujui dua kali bersamaan', async () => {
    const { store, proposal } = await storeWithPendingRestock()
    const approve = () =>
      store.owner('POST', `/hitl/proposals/${proposal.id}/decide`, { decision: 'approve' })

    const results = await Promise.all([approve(), approve()])

    expect(results.map((res) => res.status).filter((status) => status >= 500)).toEqual([])
    expect(await listAssistantOrders(store.workspaceId)).toHaveLength(1)
  })

  it('tidak mengajukan lagi saran yang baru ditolak', async () => {
    const { store, proposal } = await storeWithPendingRestock()
    await store.owner('POST', `/hitl/proposals/${proposal.id}/decide`, {
      decision: 'reject',
      decisionNote: 'Stok gudang masih ada'
    })

    await scan(store.workspaceId)

    expect(await listProposals(store, 'pending_approval')).toHaveLength(0)
  })

  it('memakai angka yang diubah pemilik sebelum menyetujui', async () => {
    const { store, productId, proposal } = await storeWithPendingRestock()

    const res = await store.owner('POST', `/hitl/proposals/${proposal.id}/decide`, {
      decision: 'approve',
      modifiedPayload: { items: [{ productId, qtyOrdered: 7, unitCostIdr: 2500 }] }
    })

    expect(res.status).toBe(200)
    expect((await listAssistantOrders(store.workspaceId))[0].totalIdr).toBe(17_500)
  })
})

describe('Model AI tidak dipercaya begitu saja', () => {
  it('tetap memberi saran aturan bila model menjawab ngawur atau mati', async () => {
    const store = await createStore()
    const supplierId = await createSupplier(store)
    await createLowStockItem(store, { name: 'Susu Segar', supplierId })

    const garbled = await scan(store.workspaceId, modelReplying('maaf, saya tidak tahu'))
    expect(garbled.run.status).toBe('completed')
    expect(await listProposals(store, 'pending_approval')).toHaveLength(1)

    const dead = await scan(store.workspaceId, {
      generateLlm: async () => {
        throw new Error('model mati')
      }
    })
    expect(dead.run.status).toBe('completed')
  })

  it('membuang usulan harga di luar batas dan tidak mengirim data pelanggan', async () => {
    const store = await createStore()
    await createQuietCustomer(store, 'Rina Wijaya', '081234567890')
    const product = await store.owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Es Kopi Susu',
      sellPriceIdr: 20000,
      costPriceIdr: 9000,
      stockQty: 50
    })
    const price = (newSellPriceIdr: number, productId = product.data.id) => ({
      actionType: 'price_change_apply',
      rationaleSummary: 'Biaya naik',
      proposedPayload: { productId, newSellPriceIdr }
    })
    const prompts: string[] = []
    const reply = JSON.stringify({
      insights: [],
      proposals: [price(30000), price(8000), price(21000, 'barang-toko-lain'), price(22000)]
    })

    await scan(store.workspaceId, modelReplying(reply, prompts))

    const changes = (await listProposals(store)).filter((p) => p.actionType.startsWith('price'))
    expect(changes.map((p) => p.proposedPayload.newSellPriceIdr)).toEqual([22000])
    expect(prompts.join(' ')).not.toContain('081234567890')
    expect(prompts.join(' ')).not.toContain('Rina')
  })
})

describe('Pesan pelanggan lewat WhatsApp', () => {
  it('menyiapkan draf, membukanya di WhatsApp, lalu menunggu 14 hari', async () => {
    const store = await createStore()
    await createQuietCustomer(store, 'Rina Wijaya', '081234567890')
    const optedOut = await createQuietCustomer(store, 'Budi', '081299998888')
    await store.owner('PATCH', `/customers/${optedOut}`, { doNotContact: true })

    await scan(store.workspaceId)

    const [proposal, ...rest] = await listProposals(store, 'pending_approval')
    expect(rest).toHaveLength(0)
    expect(proposal.customerName).toBe('Rina Wijaya')
    await store.owner('POST', `/hitl/proposals/${proposal.id}/decide`, { decision: 'approve' })

    const [message] = await listMessages(store)
    expect(message).toMatchObject({ status: 'draft', customerName: 'Rina Wijaya' })
    expect(message.renderedMessage).toContain('Halo Kak Rina')
    expect(message.whatsappUrl).toContain('https://wa.me/6281234567890?text=')

    await store.owner('POST', `/hitl/simulations/${message.id}/open`, {})
    expect((await listMessages(store))[0].status).toBe('opened')

    await scan(store.workspaceId)
    expect(await listProposals(store, 'pending_approval')).toHaveLength(0)
  })
})
