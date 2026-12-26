import { beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { createApiApp } from '@/server/api/app'
import {
  aiInsights,
  notifications,
  productIngredients,
  products,
  suppliers,
  user
} from '@/server/db/schema'
import { database, listProposals, modelReplying, scan } from '../support/assistant-fixture'
import {
  createClient,
  createStore,
  prepareTestDatabase,
  send,
  testBindings
} from '../support/store-fixture'

const DIMSUM_RAW = {
  sku: 'BHN-AYAM-DMS',
  name: 'Daging Ayam Giling',
  category: 'Bahan Baku',
  itemType: 'raw_material' as const,
  unit: 'gram' as const,
  requiresKitchen: false,
  sellPriceIdr: 0,
  costPriceIdr: 55,
  stockQty: 3000,
  minStockThreshold: 600
}

const DIMSUM_MENU = {
  sku: 'DIMSUM-AYAM',
  name: 'Dimsum Ayam Kukus',
  category: 'Dimsum',
  itemType: 'finished_good' as const,
  unit: 'porsi' as const,
  requiresKitchen: true,
  sellPriceIdr: 18000,
  costPriceIdr: 8500,
  stockQty: 0,
  minStockThreshold: 10
}

const DIMSUM_SAUCE = {
  sku: 'CHILI-OIL',
  name: 'Saus Chili Oil',
  category: 'Tambahan',
  itemType: 'finished_good' as const,
  unit: 'pcs' as const,
  requiresKitchen: false,
  sellPriceIdr: 5000,
  costPriceIdr: 1500,
  stockQty: 20,
  minStockThreshold: 5
}

const DIMSUM_LLM_REPLY = JSON.stringify({
  insights: [
    {
      insightType: 'data_readiness',
      healthStatus: 'attention',
      severity: 'warning',
      title: 'Data awal Kedai Dimsum belum terisi',
      summaryText: 'Tambahkan menu dimsum, bahan utama, dan pemasok agar kasir siap jalan.'
    }
  ],
  proposals: [
    {
      actionType: 'starter_data_seed',
      rationaleSummary: 'Rekomendasi awal khusus Kedai Dimsum.',
      proposedPayload: {
        businessLabel: 'Kedai Dimsum',
        products: [DIMSUM_RAW, DIMSUM_MENU, DIMSUM_SAUCE],
        recipes: [{ productSku: 'DIMSUM-AYAM', ingredientSku: 'BHN-AYAM-DMS', qtyRequired: 80 }],
        suppliers: [{ name: 'Pemasok Daging & Kulit Dimsum', leadTimeDays: 2 }]
      }
    }
  ]
})

beforeAll(prepareTestDatabase)

describe('Asisten pada toko kosong - fallback Kedai Kopi', () => {
  it('memberi insight kesiapan data, notifikasi lonceng, dan eksekusi atomik data awal', async () => {
    const store = await createStore('Kopi Pagi Baru')
    const result = await scan(store.workspaceId)

    expect(result.run.status).toBe('completed')
    expect(result.latestInsight?.insightType).toBe('data_readiness')
    expect(result.latestInsight?.title).toContain('Kedai Kopi')
    expect(result.approvalsCreated).toBe(1)

    const [proposal] = await listProposals(store, 'pending_approval')
    expect(proposal.actionType).toBe('starter_data_seed')

    const notifRows = await database()
      .select()
      .from(notifications)
      .where(eq(notifications.workspaceId, store.workspaceId))
    expect(notifRows.length).toBeGreaterThanOrEqual(1)

    const approve = await store.owner<{ status: string }>(
      'POST',
      `/hitl/proposals/${proposal.id}/decide`,
      { decision: 'approve' }
    )
    expect(approve.status).toBe(200)
    expect(approve.data.status).toBe('executed')

    const [addedProducts, addedRecipes, addedSuppliers] = await Promise.all([
      database().select().from(products).where(eq(products.workspaceId, store.workspaceId)),
      database()
        .select()
        .from(productIngredients)
        .where(eq(productIngredients.workspaceId, store.workspaceId)),
      database().select().from(suppliers).where(eq(suppliers.workspaceId, store.workspaceId))
    ])
    expect(addedProducts.length).toBeGreaterThanOrEqual(8)
    expect(addedRecipes.length).toBeGreaterThanOrEqual(6)
    expect(addedSuppliers.length).toBeGreaterThanOrEqual(2)

    const secondScan = await scan(store.workspaceId)
    expect(secondScan.proposalsCreated).toBe(0)
    expect(secondScan.latestInsight?.title).toContain('tinggal mulai transaksi')
  })
})

describe('Asisten pada toko kosong - model AI dan izin', () => {
  it('menerima rekomendasi model untuk F&B Lainnya dan menghormati ubah dulu', async () => {
    const store = await createStore('Dimsum Hangat')
    await store.owner('PATCH', '/workspaces/current', {
      businessType: 'other_fnb',
      businessTypeLabel: 'Kedai Dimsum'
    })

    const result = await scan(store.workspaceId, modelReplying(DIMSUM_LLM_REPLY))
    expect(result.latestInsight?.title).toBe('Data awal Kedai Dimsum belum terisi')

    const [proposal] = await listProposals(store, 'pending_approval')
    expect(proposal.actionType).toBe('starter_data_seed')

    const approve = await store.owner('POST', `/hitl/proposals/${proposal.id}/decide`, {
      decision: 'approve',
      modifiedPayload: {
        businessLabel: 'Kedai Dimsum',
        products: [DIMSUM_RAW, { ...DIMSUM_MENU, sellPriceIdr: 20000 }],
        recipes: [{ productSku: 'DIMSUM-AYAM', ingredientSku: 'BHN-AYAM-DMS', qtyRequired: 80 }],
        suppliers: [{ name: 'Pemasok Daging & Kulit Dimsum', leadTimeDays: 2 }]
      }
    })
    expect(approve.status).toBe(200)

    const savedProducts = await database()
      .select()
      .from(products)
      .where(eq(products.workspaceId, store.workspaceId))
    expect(savedProducts).toHaveLength(2)
    expect(savedProducts.find((p) => p.sku === 'DIMSUM-AYAM')?.sellPriceIdr).toBe(20000)
  })

  it('menolak persetujuan isi data awal bila jabatan tidak punya izin products:manage', async () => {
    const store = await createStore('Kedai Uji Izin')
    await scan(store.workspaceId)
    const [proposal] = await listProposals(store, 'pending_approval')

    const roleRes = await store.owner<{ id: string }>('POST', '/roles', {
      name: 'Peninjau AI',
      permissions: ['workspace:read', 'ai:read', 'ai:approve_critical']
    })
    const email = `peninjau-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    const tempPass = 'TempPass1234!'
    await store.owner('POST', '/members', {
      name: 'Peninjau',
      email,
      temporaryPassword: tempPass,
      roleId: roleRes.data.id
    })
    await database().update(user).set({ emailVerified: true }).where(eq(user.email, email))
    const loginRes = await send('POST', '/auth/sign-in/email', { email, password: tempPass })
    const cookie = loginRes.headers
      .getSetCookie()
      .map((raw) => raw.split(';')[0])
      .join('; ')
    await send(
      'POST',
      '/auth/first-password',
      { currentPassword: tempPass, newPassword: 'FinalPassword9!' },
      cookie
    )
    const reviewer = createClient(cookie)

    const res = await reviewer('POST', `/hitl/proposals/${proposal.id}/decide`, {
      decision: 'approve'
    })
    expect(res.status).toBe(403)
  })
})

describe('Screening otomatis tanpa klik manual', () => {
  it('menandai hasBeenScanned dan langsung menjalankan screening pasca-impor', async () => {
    const store = await createStore('Kedai Auto Screen')
    const before = await store.owner<{ hasBeenScanned: boolean }>('GET', '/dashboard/today')
    expect(before.status).toBe(200)
    expect(before.data.hasBeenScanned).toBe(false)

    const csv =
      'sku,nama,kategori,harga_jual,hpp,stok,min_stok,satuan\nKOPI-1,Kopi Susu,Minuman,22000,9000,2,10,pcs\n'
    const form = new FormData()
    form.append('importType', 'products')
    form.append('file', new File([csv], 'menu.csv', { type: 'text/csv' }))
    const uploadRes = await createApiApp().request(
      'http://localhost:3000/api/v1/imports/upload',
      {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          'sec-fetch-site': 'same-origin',
          cookie: store.cookie
        },
        body: form
      },
      testBindings
    )
    expect(uploadRes.status).toBe(201)
    const importId = ((await uploadRes.json()) as { data: { id: string } }).data.id

    const commitRes = await store.owner('POST', `/imports/${importId}/commit`, {})
    expect(commitRes.status).toBe(200)

    const after = await store.owner<{ hasBeenScanned: boolean }>('GET', '/dashboard/today')
    expect(after.data.hasBeenScanned).toBe(true)

    const insightRows = await database()
      .select()
      .from(aiInsights)
      .where(eq(aiInsights.workspaceId, store.workspaceId))
    expect(insightRows.length).toBeGreaterThanOrEqual(1)
  })
})
