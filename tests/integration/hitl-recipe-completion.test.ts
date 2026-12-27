import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  productIngredients,
  products,
  user
} from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'

type Bindings = { DB: D1Database; TEST_MIGRATIONS: D1Migration[]; [key: string]: unknown }

const bindings: Bindings = {
  ...(cfEnv as unknown as Bindings),
  NODE_ENV: 'test',
  APP_NAME: 'nadi-web',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  CACHE_DRIVER: 'cloudflare-kv',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-minimum-32-chars',
  BETTER_AUTH_URL: 'http://localhost:3000',
  RESEND_API_KEY: '',
  AUTH_RATE_LIMIT_PER_MIN: '50'
}

const app = createApiApp()

function post(path: string, body: unknown, cookie = '') {
  return app.request(
    `http://localhost:3000/api/v1${path}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        cookie
      },
      body: JSON.stringify(body)
    },
    bindings
  )
}

const cookiesOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')

async function setupOwner() {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await post('/auth/sign-up/email', { name: 'Pemilik Uji', email, password })
  const db = createDbClient(bindings.DB)
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, email))
  const signIn = await post('/auth/sign-in/email', { email, password })
  const cookie = cookiesOf(signIn)
  const created = await post('/workspaces', { name: 'Toko Uji', businessType: 'culinary' }, cookie)
  const { data } = (await created.json()) as { data: { workspace: { id: string } } }
  return { db, cookie, workspaceId: data.workspace.id }
}

async function seedCompletion(completeRecipe: boolean) {
  const { db, cookie, workspaceId } = await setupOwner()
  const now = new Date()
  const menuId = crypto.randomUUID()
  await db.insert(products).values({
    id: menuId,
    workspaceId,
    sku: 'MATCHA',
    name: 'Matcha Latte',
    category: 'Minuman',
    itemType: 'finished_good',
    unit: 'porsi',
    sellPriceIdr: 22_000,
    costPriceIdr: 0,
    stockQty: 8,
    createdAt: now,
    updatedAt: now
  })
  const runId = crypto.randomUUID()
  const id = crypto.randomUUID()
  await db.insert(aiAgentRuns).values({
    id: runId,
    workspaceId,
    triggerType: 'manual',
    status: 'completed',
    startedAt: now,
    createdAt: now
  })
  const item = { category: 'Minuman', requiresKitchen: false, stockQty: 0, minStockThreshold: 0 }
  await db.insert(aiActionProposals).values({
    id,
    workspaceId,
    runId,
    riskTier: 2,
    actionType: 'starter_data_seed',
    status: 'pending_approval',
    dedupeKey: `test:${id}`,
    title: 'Lengkapi resep: Matcha Latte',
    rationaleSummary: 'Uji',
    maskedEvidenceRefsJson: '[]',
    estimatedImpactIdr: 0,
    proposedPayloadJson: JSON.stringify({
      products: [
        {
          ...item,
          sku: 'MENU-MATCHA',
          name: 'Matcha Latte',
          itemType: 'finished_good',
          unit: 'porsi',
          sellPriceIdr: 1,
          costPriceIdr: 0,
          completeRecipe
        },
        {
          ...item,
          sku: 'BHN-BUBUK',
          name: 'Bubuk Matcha',
          itemType: 'raw_material',
          unit: 'gram',
          sellPriceIdr: 0,
          costPriceIdr: 300
        }
      ],
      recipes: [{ productSku: 'MENU-MATCHA', ingredientSku: 'BHN-BUBUK', qtyRequired: 15 }]
    }),
    createdAt: now,
    updatedAt: now
  })
  const res = await post(`/hitl/proposals/${id}/decide`, { decision: 'approve' }, cookie)
  const menus = await db.select().from(products).where(eq(products.workspaceId, workspaceId))
  const recipes = await db
    .select()
    .from(productIngredients)
    .where(eq(productIngredients.workspaceId, workspaceId))
  return { status: res.status, menuId, menus, recipes }
}

describe('recipe completion for an existing menu', () => {
  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('attaches the recipe without duplicating or repricing the menu', async () => {
    const result = await seedCompletion(true)
    expect(result.status).toBe(200)
    expect(result.menus.map((row) => row.name).sort()).toEqual(['Bubuk Matcha', 'Matcha Latte'])
    expect(result.menus.find((row) => row.id === result.menuId)?.sellPriceIdr).toBe(22_000)
    expect(result.recipes).toHaveLength(1)
    expect(result.recipes[0]!.productId).toBe(result.menuId)
  })

  it('leaves an existing menu alone when the proposal does not ask for it', async () => {
    const result = await seedCompletion(false)
    expect(result.status).toBe(200)
    expect(result.recipes).toHaveLength(0)
  })
})
