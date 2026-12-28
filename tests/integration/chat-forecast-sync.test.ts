import { beforeAll, describe, expect, it } from 'vitest'
import { sendChatMessage } from '@/server/modules/chat/chat.service'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

type Actor = Parameters<typeof sendChatMessage>[0]

describe('Asisten memakai perkiraan yang sama dengan halaman', () => {
  it('mengirim angka halaman Perkiraan Ramai ke AI dan tetap menjawab saat AI mati', async () => {
    const store = await createStore('Kedai Perkiraan')
    const me = await store.owner<{
      user: { id: string; email: string; name: string; role: 'user' }
      activeWorkspace: { workspaceId: string }
    }>('GET', '/auth/me')
    const actor: Actor = {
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
    await store.owner('POST', '/catalog/products', {
      name: 'Soto Ayam',
      sellPriceIdr: 15000,
      stockQty: 10,
      requiresKitchen: true
    })
    const order = await sendChatMessage(actor, { message: 'Buat pesanan' }, testBindings, {
      generateLlm: async () => ({
        modelId: 'test-model',
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        text: JSON.stringify({
          reply: 'Siap.',
          followups: [],
          action: {
            kind: 'sales_order',
            items: [{ productName: 'Soto Ayam', qty: 6 }],
            paymentMethod: 'qris'
          }
        })
      })
    })
    await store.owner('POST', `/hitl/proposals/${order.assistantMessage.proposal!.id}/decide`, {
      decision: 'approve'
    })
    const plan = await store.owner<{ menus: Array<{ name: string; tomorrowUnits: number }> }>(
      'GET',
      '/forecast/plan'
    )
    expect(plan.data.menus[0]?.name, JSON.stringify(plan)).toBe('Soto Ayam')

    let prompt = ''
    await sendChatMessage(actor, { message: 'Besok ramai tidak?' }, testBindings, {
      generateLlm: async (params) => {
        prompt = JSON.stringify(params)
        return {
          modelId: 'test-model',
          usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
          text: JSON.stringify({ reply: 'Cek.', followups: [], action: null })
        }
      }
    })
    const tomorrow = plan.data.menus[0].tomorrowUnits
    expect(prompt).toContain(`\\"tomorrowTotalUnits\\":${tomorrow}`)
    expect(prompt).toContain('\\"transactionCountToday\\":1')

    const offline = await sendChatMessage(actor, { message: 'Besok ramai tidak?' }, testBindings, {
      generateLlm: async () => {
        throw new Error('AI mati')
      }
    })
    expect(offline.assistantMessage.content).toContain(`besok sekitar ${tomorrow} porsi`)
  })
})
