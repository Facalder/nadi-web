import { beforeAll, describe, expect, it } from 'vitest'
import { sendChatMessage } from '@/server/modules/chat/chat.service'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

beforeAll(prepareTestDatabase)

type Client = Awaited<ReturnType<typeof createStore>>['owner']
type Actor = Parameters<typeof sendChatMessage>[0]

async function buildActor(client: Client): Promise<Actor> {
  const me = await client<{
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

async function propose(actor: Actor, action: Record<string, unknown>) {
  const turn = await sendChatMessage(actor, { message: 'Tolong kerjakan' }, testBindings, {
    generateLlm: async () => ({
      modelId: 'test-model',
      usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      text: JSON.stringify({ reply: 'Siap.', followups: [], action })
    })
  })
  return turn.assistantMessage
}

function decide(client: Client, proposalId: string, extra: Record<string, unknown> = {}) {
  return client<{ status: string }>('POST', `/hitl/proposals/${proposalId}/decide`, {
    decision: 'approve',
    ...extra
  })
}

async function proposeAndApprove(client: Client, actor: Actor, action: Record<string, unknown>) {
  const message = await propose(actor, action)
  expect(message.proposal, message.content).toBeTruthy()
  const decided = await decide(client, message.proposal!.id)
  expect(decided.status, JSON.stringify(decided)).toBe(200)
  expect(decided.data.status).toBe('executed')
}

async function setup() {
  const store = await createStore()
  const cashier = await createCashier(store)
  const actor = await buildActor(store.owner)
  const members = async () =>
    (
      await store.owner<{
        items: Array<{ name: string; isActive: boolean; jobTitle: string | null }>
      }>('GET', '/members')
    ).data.items
  const cashierRow = async () => (await members()).find((item) => item.name === 'Kasir Uji')
  return { ...store, cashier, actor, members, cashierRow }
}

const access = (operation: string, target: string, extra: Record<string, unknown> = {}) => ({
  kind: 'manage_access',
  operation,
  target,
  ...extra
})

describe('Asisten mengelola tim, jabatan, dan transaksi lewat persetujuan', () => {
  it('mengubah, menonaktifkan, lalu mengeluarkan karyawan', async () => {
    const { owner, actor, cashierRow } = await setup()

    await proposeAndApprove(
      owner,
      actor,
      access('member_update', 'Kasir Uji', { jobTitle: 'Barista' })
    )
    expect((await cashierRow())?.jobTitle).toBe('Barista')
    await proposeAndApprove(owner, actor, access('member_deactivate', 'Kasir Uji'))
    expect((await cashierRow())?.isActive).toBe(false)
    await proposeAndApprove(owner, actor, access('member_remove', 'Kasir Uji'))
    expect(await cashierRow()).toBeUndefined()
  })

  it('mengubah dan menghapus jabatan buatan', async () => {
    const { owner, actor } = await setup()
    await owner('POST', '/roles', { name: 'Runner', permissions: ['workspace:read'] })
    const roles = async () =>
      (await owner<Array<{ name: string; permissions: string[] }>>('GET', '/roles')).data

    await proposeAndApprove(
      owner,
      actor,
      access('role_update', 'Runner', { addPermissions: ['products:read'] })
    )
    expect((await roles()).find((role) => role.name === 'Runner')?.permissions).toContain(
      'products:read'
    )
    await proposeAndApprove(owner, actor, access('role_delete', 'Runner'))
    expect((await roles()).map((role) => role.name)).not.toContain('Runner')
  })

  it('membatalkan transaksi dan mengembalikan stok', async () => {
    const { owner, actor } = await setup()
    const menu = await owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Es Teh',
      sellPriceIdr: 10000,
      stockQty: 20
    })
    const sale = await owner<{ receiptNo: string }>('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      amountPaidIdr: 10000,
      items: [{ productId: menu.data.id, qty: 1 }]
    })

    await proposeAndApprove(
      owner,
      actor,
      access('transaction_void', sale.data.receiptNo, { reason: 'Salah pesanan' })
    )
    const products = await owner<{ items: Array<{ id: string; stockQty: number }> }>(
      'GET',
      '/catalog/products'
    )
    expect(products.data.items.find((item) => item.id === menu.data.id)?.stockQty).toBe(20)
  })

  it('menolak yang tidak berhak dan tidak mengubah data', async () => {
    const { owner, cashier, actor, cashierRow, members } = await setup()

    const fromCashier = await propose(
      await buildActor(cashier),
      access('member_remove', 'Pemilik Uji')
    )
    expect(fromCashier.proposal).toBeFalsy()

    const pending = await propose(actor, access('member_deactivate', 'Kasir Uji'))
    expect((await decide(cashier, pending.proposal!.id)).status).toBe(403)
    const tampered = await decide(owner, pending.proposal!.id, {
      modifiedPayload: { operation: 'member_remove' }
    })
    expect(tampered.status).toBe(400)
    expect((await cashierRow())?.isActive).toBe(true)

    const self = await propose(actor, access('member_deactivate', 'Pemilik Uji'))
    expect((await decide(owner, self.proposal!.id)).status).toBeGreaterThanOrEqual(400)
    expect((await members()).find((item) => item.name === 'Pemilik Uji')?.isActive).toBe(true)
  })
})
