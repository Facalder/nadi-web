import { beforeAll, describe, expect, it } from 'vitest'
import { sendChatMessage } from '@/server/modules/chat/chat.service'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('Modul chat asisten dan alur kerja otomatis', () => {
  it('menyimpan obrolan, menyiapkan saran promo HITL, dan menyarankan pengingat otomatis untuk dikonfirmasi', async () => {
    const store = await createStore('Kedai Obrolan')

    const first = await store.owner<{
      thread: { id: string }
      assistantMessage: {
        content: string
        traces: Array<{ title: string }>
        proposal: { id: string; actionType: string } | null
      }
    }>('POST', '/chat/messages', {
      message: 'Buatkan promo diskon untuk pelanggan minggu ini'
    })
    expect(first.status).toBe(201)
    expect(first.data.assistantMessage.proposal?.actionType).toBe('promo_draft')
    expect(
      first.data.assistantMessage.traces.every((step) => !/openrouter|kunci ai/i.test(step.title))
    ).toBe(true)

    const proposalId = first.data.assistantMessage.proposal!.id
    const approve = await store.owner<{ status: string }>(
      'POST',
      `/hitl/proposals/${proposalId}/decide`,
      { decision: 'approve' }
    )
    expect(approve.status).toBe(200)
    expect(approve.data.status).toBe('executed')

    const second = await store.owner<{
      suggestedWorkflow: {
        name: string
        description: string
        triggerType: string
        actionType: string
      } | null
    }>('POST', '/chat/messages', {
      threadId: first.data.thread.id,
      message: 'Buat alur kerja otomatis cek stok setiap pagi'
    })
    expect(second.status).toBe(201)
    expect(second.data.suggestedWorkflow?.triggerType).toBe('daily_morning')
    expect(second.data.suggestedWorkflow?.actionType).toBe('stock_check')

    const beforeConfirm = await store.owner<Array<{ id: string }>>('GET', '/chat/workflows')
    expect(beforeConfirm.status).toBe(200)
    expect(beforeConfirm.data).toHaveLength(0)

    const confirmed = await store.owner<{ id: string; isActive: boolean }>(
      'POST',
      '/chat/workflows',
      second.data.suggestedWorkflow!
    )
    expect(confirmed.status).toBe(201)
    expect(confirmed.data.isActive).toBe(true)

    const wfId = confirmed.data.id
    const toggled = await store.owner<{ isActive: boolean }>('PATCH', `/chat/workflows/${wfId}`, {
      isActive: false
    })
    expect(toggled.status).toBe(200)
    expect(toggled.data.isActive).toBe(false)

    const deleted = await store.owner<{ deleted: true }>('DELETE', `/chat/workflows/${wfId}`)
    expect(deleted.status).toBe(200)
    expect(deleted.data.deleted).toBe(true)
  })
})

describe('Keamanan jeda asisten dan isolasi chat', () => {
  it('memblokir chat dan aktivasi pengingat saat jeda asisten aktif', async () => {
    const store = await createStore('Kedai Jeda Asisten')

    const created = await store.owner<{ id: string }>('POST', '/chat/workflows', {
      name: 'Cek stok pagi',
      description: 'Ingatkan bahan tipis tiap pagi',
      triggerType: 'daily_morning',
      actionType: 'stock_check'
    })
    expect(created.status).toBe(201)

    const paused = await store.owner('POST', '/governance/kill-switch', {
      reason: 'Audit sementara'
    })
    expect(paused.status).toBe(200)

    const chatBlocked = await store.owner('POST', '/chat/messages', {
      message: 'Ringkas toko hari ini'
    })
    expect(chatBlocked.status).toBe(409)

    const createBlocked = await store.owner('POST', '/chat/workflows', {
      name: 'Ringkas sore',
      description: '',
      triggerType: 'daily_evening',
      actionType: 'sales_recap'
    })
    expect(createBlocked.status).toBe(409)

    const pauseAllowed = await store.owner<{ isActive: boolean }>(
      'PATCH',
      `/chat/workflows/${created.data.id}`,
      { isActive: false }
    )
    expect(pauseAllowed.status).toBe(200)

    const enableBlocked = await store.owner('PATCH', `/chat/workflows/${created.data.id}`, {
      isActive: true
    })
    expect(enableBlocked.status).toBe(409)
  })

  it('mengisolasi riwayat obrolan antar pengguna dan membatasi izin kasir', async () => {
    const store = await createStore('Kedai Isolasi Chat')
    const cashier = await createCashier(store)

    const ownerMsg = await store.owner<{ thread: { id: string } }>('POST', '/chat/messages', {
      message: 'Ringkas toko hari ini'
    })
    expect(ownerMsg.status).toBe(201)

    const cashierPeek = await cashier('GET', `/chat/threads/${ownerMsg.data.thread.id}/messages`)
    expect(cashierPeek.status).toBe(404)

    const cashierChat = await cashier<{
      assistantMessage: { content: string; proposal: unknown }
    }>('POST', '/chat/messages', {
      message: 'Bagaimana status shift kasir saat ini?'
    })
    expect(cashierChat.status).toBe(201)
    expect(cashierChat.data.assistantMessage.content).toContain('Shift kasir')

    const cashierWorkflow = await cashier('POST', '/chat/workflows', {
      name: 'Cek pagi',
      description: '',
      triggerType: 'daily_morning',
      actionType: 'stock_check'
    })
    expect(cashierWorkflow.status).toBe(403)
  })

  it('tidak membalas ringkasan acak saat pertanyaan spesifik gagal dijawab AI', async () => {
    const store = await createStore('Kedai Jawaban Jujur')

    const offTopicCheck = await store.owner<{
      assistantMessage: { content: string; traces: Array<{ status: string }> }
    }>('POST', '/chat/messages', {
      message: 'Bagaimana cara melatih barista baru agar cepat hafal resep?'
    })
    expect(offTopicCheck.status).toBe(201)
    expect(offTopicCheck.data.assistantMessage.content).toContain('sedang sibuk')
    expect(offTopicCheck.data.assistantMessage.content).not.toContain('Omzet hari ini')
  })
})

describe('Pencarian web dan rekomendasi pemasok di chat', () => {
  it('tidak salah membalas status stok saat diminta mencari pemasok bahan kue', async () => {
    const store = await createStore('Senja Kopi')

    const res = await store.owner<{
      assistantMessage: { content: string }
    }>('POST', '/chat/messages', {
      message: 'Carikan pemasok untuk bahan-bahan kue yang murah meriah'
    })
    expect(res.status).toBe(201)
    expect(res.data.assistantMessage.content).not.toContain('masih aman di atas batas minimum')
    expect(res.data.assistantMessage.content.toLowerCase()).toContain('pemasok')
  })

  it('menjalankan pencarian web, menyiapkan rekomendasi pemasok, dan menyimpannya ke database saat disetujui', async () => {
    const store = await createStore('Kedai Kue Nusantara')
    const me = await store.owner<{
      user: { id: string; email: string; name: string; role: 'user' | 'super_admin' }
      activeWorkspace: {
        workspaceId: string
        workspaceName: string
        roleId: string
        roleSlug: string
        roleName: string
        systemKey: 'owner' | 'manager' | 'cashier' | 'staff' | null
        effectivePermissions: readonly string[]
        maxPoAmountIdr: number | null
        maxDiscountPercent: number | null
      }
    }>('GET', '/auth/me')
    expect(me.status).toBe(200)

    const result = await sendChatMessage(
      {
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
      },
      { message: 'Carikan pemasok untuk bahan-bahan kue yang murah meriah' },
      testBindings,
      {
        searchWeb: async () => [
          {
            title: 'TBK Sahabat Kue',
            url: 'https://sahabatkue.example',
            snippet:
              'Distributor bahan kue grosir: tepung, mentega, gula halus. Hubungi Ibu Sari 081234567890, order@sahabatkue.example.'
          }
        ],
        generateLlm: async () => ({
          modelId: 'test-search-model',
          usedWebSearch: true,
          usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 },
          text: JSON.stringify({
            reply:
              'Saya menemukan 1 pemasok bahan kue grosir yang cocok: TBK Sahabat Kue. Klik Setujui di bawah untuk menyimpannya langsung ke daftar pemasok tokomu.',
            followups: ['Buat draf belanja stok'],
            action: {
              kind: 'recommend_suppliers',
              title: 'Simpan rekomendasi pemasok bahan kue',
              suppliers: [
                {
                  name: 'TBK Sahabat Kue',
                  contactName: 'Ibu Sari',
                  phone: '081234567890',
                  email: 'order@sahabatkue.example',
                  leadTimeDays: 1,
                  notes: 'Grosir tepung, mentega, dan gula halus harga hemat.'
                }
              ]
            }
          })
        })
      }
    )

    expect(
      result.assistantMessage.traces.some((step) => step.title === 'Mencari referensi di web')
    ).toBe(true)
    expect(result.assistantMessage.proposal?.actionType).toBe('starter_data_seed')

    const proposalId = result.assistantMessage.proposal!.id
    const approved = await store.owner<{ status: string }>(
      'POST',
      `/hitl/proposals/${proposalId}/decide`,
      { decision: 'approve' }
    )
    expect(approved.status).toBe(200)
    expect(approved.data.status).toBe('executed')

    const suppliersRes = await store.owner<{
      items: Array<{
        name: string
        contactName: string | null
        phone: string | null
        email: string | null
      }>
    }>('GET', '/catalog/suppliers')
    expect(suppliersRes.status).toBe(200)
    const saved = suppliersRes.data.items.find((sup) => sup.name === 'TBK Sahabat Kue')
    expect(saved).toBeDefined()
    expect(saved?.contactName).toBe('Ibu Sari')
    expect(saved?.phone).toBe('081234567890')
    expect(saved?.email).toBe('order@sahabatkue.example')
  })
})
