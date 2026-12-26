import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { aiChatMessages } from '@/server/db/schema'
import { getThreadMessages } from '@/server/modules/chat/chat.service'
import { addProduct, chat, createStore, loadActor, scriptedModel } from '../support/chat-fixture'
import { prepareTestDatabase, testBindings } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

const cashflow = {
  reply: 'Siap saya catat.',
  action: {
    kind: 'create_cashflow',
    entries: [{ description: 'Beli gas', amountIdr: 25000 }]
  }
}

type Products = {
  items: Array<{ name: string; sku: string; stockQty: number; sellPriceIdr: number }>
}

describe('Asisten menyimpan saran ke database', () => {
  it('menautkan permintaan berulang ke saran yang masih menunggu', async () => {
    const store = await createStore('Kedai Ulang')
    const actor = await loadActor(store)

    const first = await chat(actor, 'catat beli gas', scriptedModel([cashflow]))
    const second = await chat(actor, 'catat beli gas', scriptedModel([cashflow]))

    expect(second.assistantMessage.proposal?.id).toBe(first.assistantMessage.proposal?.id)
    expect(second.assistantMessage.content).toContain('masih menunggu')
  })

  it('menegaskan saran belum dijalankan walau model mengaku sudah', async () => {
    const store = await createStore('Kedai Jujur')
    const actor = await loadActor(store)

    const sent = await chat(
      actor,
      'catat beli gas',
      scriptedModel([{ ...cashflow, reply: 'Sudah saya catat.' }])
    )

    expect(sent.assistantMessage.content).toContain('belum dijalankan')
  })

  it('menyimpan menu baru walau kode dari model sudah dipakai', async () => {
    const store = await createStore('Kedai Kode')
    const actor = await loadActor(store)
    await addProduct(store, 'KOPI-01', 'Kopi Hitam')

    const sent = await chat(
      actor,
      'tambah menu es teh',
      scriptedModel([
        {
          reply: 'Siap.',
          action: {
            kind: 'create_products',
            products: [{ sku: 'KOPI-01', name: 'Es Teh', sellPriceIdr: 8000 }]
          }
        }
      ])
    )
    const approved = await store.owner(
      'POST',
      `/hitl/proposals/${sent.assistantMessage.proposal!.id}/decide`,
      { decision: 'approve' }
    )
    expect(approved.status).toBe(200)

    const list = await store.owner<Products>('GET', '/catalog/products')
    const saved = list.data.items.find((item) => item.name === 'Es Teh')
    expect(saved).toBeDefined()
    expect(saved?.sku).not.toBe('KOPI-01')
  })

  it('mengubah stok dan harga lewat persetujuan', async () => {
    const store = await createStore('Kedai Stok')
    const actor = await loadActor(store)
    await addProduct(store, 'SUSU-01', 'Susu Segar', 10)

    for (const action of [
      { kind: 'adjust_stock', productName: 'susu segar', qtyDelta: 5 },
      { kind: 'change_price', productName: 'Susu Segar', newSellPriceIdr: 22000 }
    ]) {
      const sent = await chat(actor, 'ubah susu', scriptedModel([{ reply: 'Siap.', action }]))
      const decided = await store.owner(
        'POST',
        `/hitl/proposals/${sent.assistantMessage.proposal!.id}/decide`,
        { decision: 'approve' }
      )
      expect(decided.status).toBe(200)
    }

    const list = await store.owner<Products>('GET', '/catalog/products')
    const saved = list.data.items.find((item) => item.name === 'Susu Segar')
    expect(saved?.stockQty).toBe(15)
    expect(saved?.sellPriceIdr).toBe(22000)
  })

  it('membuat pesanan beli dari obrolan lewat persetujuan', async () => {
    const store = await createStore('Kedai Pesanan')
    const actor = await loadActor(store)
    await addProduct(store, 'SUSU-01', 'Susu Segar', 10)
    await store.owner('POST', '/catalog/suppliers', { name: 'Toko Roti Sari', leadTimeDays: 3 })
    const action = {
      kind: 'create_purchase_order',
      supplierName: 'Toko Roti Sari',
      items: [{ productName: 'Susu Segar', qty: 4 }]
    }

    const sent = await chat(actor, 'pesan susu', scriptedModel([{ reply: 'Siap.', action }]))
    const decided = await store.owner(
      'POST',
      `/hitl/proposals/${sent.assistantMessage.proposal!.id}/decide`,
      { decision: 'approve' }
    )

    expect(decided.status).toBe(200)
  })
})

describe('Asisten menjawab sesuai data', () => {
  it('mempertahankan jawaban saat aksi dari model tidak valid', async () => {
    const actor = await loadActor(await createStore('Kedai Aksi'))
    const prompts: string[] = []

    const sent = await chat(
      actor,
      'buat promo',
      scriptedModel(
        [{ reply: 'Ini ide promonya.', action: { kind: 'promo', discountValue: 90 } }],
        prompts
      )
    )

    expect(sent.assistantMessage.content).toContain('Ini ide promonya.')
    expect(sent.assistantMessage.proposal).toBeNull()
    expect(prompts).toHaveLength(2)
  })

  it('tidak menambah aksi tebakan saat model sengaja tanpa aksi', async () => {
    const actor = await loadActor(await createStore('Kedai Tanya'))

    const sent = await chat(
      actor,
      'apa itu pengingat otomatis?',
      scriptedModel([{ reply: 'Pengingat berjalan sendiri sesuai jadwal.', action: null }])
    )

    expect(sent.suggestedWorkflow).toBeNull()
  })

  it('mengirim menu yang ditanyakan walau di luar urutan awal', async () => {
    const store = await createStore('Kedai Banyak Menu')
    const actor = await loadActor(store)
    for (let index = 0; index < 45; index += 1) {
      await addProduct(store, `MN-${index + 100}`, `Menu ${index + 100}`)
    }
    await addProduct(store, 'ZZ-01', 'Zuppa Sup')
    const prompts: string[] = []

    await chat(actor, 'berapa harga zuppa sup?', scriptedModel([{ reply: 'Ada.' }], prompts))

    expect(prompts[0]).toContain('Zuppa Sup')
  })

  it('menolak pemasok yang tidak ada di hasil pencarian', async () => {
    const actor = await loadActor(await createStore('Kedai Pemasok'))

    const sent = await chat(
      actor,
      'carikan pemasok susu',
      scriptedModel([
        {
          reply: 'Ini pemasoknya.',
          action: { kind: 'recommend_suppliers', suppliers: [{ name: 'PT Karangan Jaya' }] }
        }
      ])
    )

    expect(sent.assistantMessage.proposal).toBeNull()
  })

  it('menampilkan pesan terbaru pada obrolan panjang', async () => {
    const actor = await loadActor(await createStore('Kedai Panjang'))
    const first = await chat(actor, 'halo', scriptedModel([{ reply: 'Halo.' }]))
    const threadId = first.thread.id
    const base = Date.now() + 1000
    for (let index = 0; index < 70; index += 1) {
      await createDbClient(testBindings.DB)
        .insert(aiChatMessages)
        .values({
          workspaceId: actor.activeWorkspaceId!,
          threadId,
          role: 'user',
          content: `pesan ${index}`,
          createdAt: new Date(base + index),
          updatedAt: new Date(base + index)
        })
    }

    const messages = await getThreadMessages(actor, threadId, testBindings)

    expect(messages.at(-1)?.content).toBe('pesan 69')
  })
})
