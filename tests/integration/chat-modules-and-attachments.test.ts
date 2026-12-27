import { beforeAll, describe, expect, it } from 'vitest'
import { sendChatMessage } from '@/server/modules/chat/chat.service'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='

async function buildOwnerActor(store: Awaited<ReturnType<typeof createStore>>) {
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

describe('Akses lintas modul dan lampiran gambar/CSV pada chat asisten', () => {
  it('membuat jabatan baru dan produk baru dari obrolan lalu menyimpannya ke database', async () => {
    const store = await createStore('Kedai Multi Modul')
    const actor = await buildOwnerActor(store)

    const roleTurn = await sendChatMessage(
      actor,
      { message: 'Buatkan jabatan Kepala Barista untuk kelola menu dan dapur' },
      testBindings,
      {
        generateLlm: async () => ({
          modelId: 'test-model',
          usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 },
          text: JSON.stringify({
            reply: 'Siap, jabatan Kepala Barista sudah saya rancang.',
            followups: ['Tambah produk baru'],
            action: {
              kind: 'create_role',
              name: 'Kepala Barista',
              description: 'Mengelola menu, stok, dan layar dapur',
              permissions: ['workspace:read', 'products:read', 'products:manage', 'pos:kitchen']
            }
          })
        })
      }
    )
    expect(roleTurn.assistantMessage.proposal?.actionType).toBe('role_create')

    const approveRole = await store.owner<{ status: string }>(
      'POST',
      `/hitl/proposals/${roleTurn.assistantMessage.proposal!.id}/decide`,
      { decision: 'approve' }
    )
    expect(approveRole.status).toBe(200)
    expect(approveRole.data.status).toBe('executed')

    const rolesRes = await store.owner<Array<{ name: string; slug: string }>>('GET', '/roles')
    expect(rolesRes.status).toBe(200)
    expect(rolesRes.data.some((role) => role.name === 'Kepala Barista')).toBe(true)

    const productTurn = await sendChatMessage(
      actor,
      { message: 'Tambahkan produk baru Matcha Latte harga Rp28.000 modal Rp11.000 stok 25' },
      testBindings,
      {
        generateLlm: async () => ({
          modelId: 'test-model',
          usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 },
          text: JSON.stringify({
            reply: 'Produk Matcha Latte siap ditambahkan ke katalog.',
            followups: ['Cek daftar menu'],
            action: {
              kind: 'create_products',
              title: 'Tambah produk Matcha Latte',
              products: [
                {
                  name: 'Matcha Latte',
                  category: 'Minuman',
                  itemType: 'finished_good',
                  unit: 'pcs',
                  sellPriceIdr: 28000,
                  costPriceIdr: 11000,
                  stockQty: 25,
                  minStockThreshold: 5,
                  requiresKitchen: true
                }
              ]
            }
          })
        })
      }
    )
    expect(productTurn.assistantMessage.proposal?.actionType).toBe('starter_data_seed')

    const approveProduct = await store.owner<{ status: string }>(
      'POST',
      `/hitl/proposals/${productTurn.assistantMessage.proposal!.id}/decide`,
      { decision: 'approve' }
    )
    expect(approveProduct.status).toBe(200)
    expect(approveProduct.data.status).toBe('executed')

    const productsRes = await store.owner<{ items: Array<{ name: string; sellPriceIdr: number }> }>(
      'GET',
      '/catalog/products'
    )
    expect(productsRes.status).toBe(200)
    const matcha = productsRes.data.items.find((item) => item.name === 'Matcha Latte')
    expect(matcha?.sellPriceIdr).toBe(28000)
  })
})

describe('Lampiran gambar dan CSV pada chat asisten', () => {
  it('membaca lampiran CSV pelanggan dan lampiran gambar lalu meneruskan ke model', async () => {
    const store = await createStore('Kedai Lampiran')
    const actor = await buildOwnerActor(store)
    let capturedPrompt = ''
    let capturedImagesCount = 0

    const turn = await sendChatMessage(
      actor,
      {
        message: 'Catat daftar pelanggan dari berkas CSV ini dan cek fotonya',
        attachments: [
          {
            kind: 'csv',
            name: 'pelanggan.csv',
            mimeType: 'text/csv',
            content: 'nama,telepon,email\nDina Kartika,081299887766,dina@contoh.id\n'
          },
          {
            kind: 'image',
            name: 'kartu-member.png',
            mimeType: 'image/png',
            dataUrl: SAMPLE_PNG_DATA_URL
          }
        ]
      },
      testBindings,
      {
        generateLlm: async (input) => {
          capturedPrompt = input.prompt
          capturedImagesCount = input.images?.length ?? 0
          return {
            modelId: 'test-vision-model',
            usage: { inputTokens: 15, outputTokens: 25, totalTokens: 40 },
            text: JSON.stringify({
              reply: 'Data pelanggan Dina Kartika dari pelanggan.csv siap dicatat.',
              followups: ['Lihat daftar pelanggan'],
              action: {
                kind: 'create_customers',
                title: 'Catat 1 pelanggan dari pelanggan.csv',
                customers: [
                  {
                    fullName: 'Dina Kartika',
                    phone: '081299887766',
                    email: 'dina@contoh.id',
                    segmentTag: 'regular'
                  }
                ]
              }
            })
          }
        }
      }
    )

    expect(capturedPrompt).toContain('pelanggan.csv')
    expect(capturedPrompt).toContain('[DATA_PRIBADI_MASKED]')
    expect(capturedPrompt).not.toContain('Dina Kartika')
    expect(capturedPrompt).not.toContain('081299887766')
    expect(capturedImagesCount).toBe(1)
    expect(
      turn.assistantMessage.traces.some((step) => step.title === 'Membaca lampiran (2 berkas)')
    ).toBe(true)
    expect(turn.assistantMessage.proposal?.actionType).toBe('customer_create')

    const approveCustomer = await store.owner<{ status: string }>(
      'POST',
      `/hitl/proposals/${turn.assistantMessage.proposal!.id}/decide`,
      { decision: 'approve' }
    )
    expect(approveCustomer.status).toBe(200)
    expect(approveCustomer.data.status).toBe('executed')

    const customersRes = await store.owner<{
      items: Array<{ fullName: string; phone: string | null }>
    }>('GET', '/customers')
    expect(customersRes.status).toBe(200)
    const dina = customersRes.data.items.find((c) => c.fullName === 'Dina Kartika')
    expect(dina?.phone).toBe('081299887766')
  })
})

describe('Workflow fleksibel (jadwal kustom, ubah, dan jalankan sekarang)', () => {
  it('membuat workflow jadwal kustom, mengubah konfigurasi, dan menjalankannya langsung', async () => {
    const store = await createStore('Kedai Workflow Fleksibel')

    const created = await store.owner<{
      id: string
      description: string
      condition: { scheduleTime?: string; daysOfWeek?: number[] }
      actionConfig: { outputChannel: string }
    }>('POST', '/chat/workflows', {
      name: 'Pantau kas pagi',
      description: 'Jalan otomatis setiap hari kerja agar operasional toko jalan lancar.',
      triggerType: 'custom_schedule',
      actionType: 'cashflow_recap',
      condition: { scheduleTime: '07:30', daysOfWeek: [1, 2, 3, 4, 5], cooldownHours: 6 },
      actionConfig: { outputChannel: 'notification' }
    })
    expect(created.status).toBe(201)
    expect(created.data.description).not.toContain('[ALAMAT_MASKED]')
    expect(created.data.condition.scheduleTime).toBe('07:30')

    const updated = await store.owner<{
      name: string
      triggerType: string
      condition: { thresholdAmountIdr?: number; quietHoursStart?: string }
      actionConfig: { secondaryActionType?: string; notificationSeverity: string }
    }>('PATCH', `/chat/workflows/${created.data.id}`, {
      name: 'Pantau pengeluaran tinggi',
      triggerType: 'interval',
      condition: {
        intervalHours: 4,
        thresholdAmountIdr: 500000,
        categoryFilter: 'Minuman',
        stockBufferMultiplier: 1.5,
        cooldownHours: 4,
        quietHoursStart: '22:00',
        quietHoursEnd: '06:00'
      },
      actionConfig: {
        outputChannel: 'notification',
        notificationSeverity: 'warning',
        secondaryActionType: 'promo_suggest',
        maxDiscountPercent: 15,
        promoDurationDays: 5
      }
    })
    expect(updated.status).toBe(200)
    expect(updated.data.name).toBe('Pantau pengeluaran tinggi')
    expect(updated.data.condition.thresholdAmountIdr).toBe(500000)
    expect(updated.data.condition.quietHoursStart).toBe('22:00')
    expect(updated.data.actionConfig.secondaryActionType).toBe('promo_suggest')
    expect(updated.data.actionConfig.notificationSeverity).toBe('warning')

    const ran = await store.owner<{
      workflowId: string
      summary: string
      notificationId: string | null
    }>('POST', `/chat/workflows/${created.data.id}/run`)
    expect(ran.status).toBe(200)
    expect(ran.data.workflowId).toBe(created.data.id)
    expect(ran.data.summary).toContain('Pengeluaran 7 hari terakhir')
    expect(ran.data.summary).toContain('diskon ringan hingga 15% selama 5 hari')
    expect(ran.data.notificationId).toBeTruthy()
  })
})
