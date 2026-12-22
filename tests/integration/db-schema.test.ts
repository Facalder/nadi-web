import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq, isNull } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { toAppError } from '@/server/api/errors'
import { createDbClient, type AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  products,
  trash,
  user,
  workspaceAiPolicies,
  workspaces
} from '@/server/db/schema'
import { USER_ROLES, WORKSPACE_ROLES } from '@/shared/enums'

type TestBindings = {
  DB: D1Database
  TEST_MIGRATIONS: D1Migration[]
}

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

async function seedWorkspaceAndProduct(db: AppDatabase, suffix: string) {
  const userId = crypto.randomUUID()
  const workspaceId = crypto.randomUUID()
  const productId = crypto.randomUUID()

  await db.batch([
    db.insert(user).values({
      id: userId,
      name: 'Budi Pemilik',
      email: `budi-${suffix}@nadi.test`
    }),
    db.insert(workspaces).values({
      id: workspaceId,
      ownerId: userId,
      name: `Kopi Nadi ${suffix}`,
      slug: `kopi-nadi-${suffix}`,
      businessType: 'coffee_shop'
    }),
    db.insert(workspaceAiPolicies).values({
      workspaceId
    }),
    db.insert(products).values({
      id: productId,
      workspaceId,
      sku: 'KOPI-01',
      name: 'Es Kopi Susu',
      sellPriceIdr: 22000,
      costPriceIdr: 9000,
      stockQty: 50
    })
  ])

  return { userId, workspaceId, productId }
}

async function expectErrorStatus(action: () => Promise<unknown>, status: number): Promise<void> {
  let captured: unknown = null
  try {
    await action()
  } catch (error) {
    captured = error
  }
  expect(toAppError(captured).statusCode).toBe(status)
}

describe('Integrasi Drizzle D1 UUID, Enum & Partial Index di workerd', () => {
  const bindings = cfEnv as unknown as TestBindings

  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menghasilkan UUID otomatis, db.batch(), partial index SKU, dan soft-delete ke trash', async () => {
    const db = createDbClient(bindings.DB)
    const now = new Date()

    const [createdUser] = await db
      .insert(user)
      .values({
        name: 'Auto UUID Owner',
        email: 'auto-uuid@nadi.test'
      })
      .returning({ id: user.id, role: user.role })

    expect(createdUser.id).toMatch(UUID_V4_RE)
    expect(createdUser.role).toBe('owner')
    expect(USER_ROLES).toEqual(['super_admin', 'owner', 'manager', 'cashier', 'staff'])
    expect(WORKSPACE_ROLES).toEqual(['owner', 'manager', 'cashier', 'staff'])

    const { userId, workspaceId, productId } = await seedWorkspaceAndProduct(db, 'a')

    await expectErrorStatus(
      () =>
        db.insert(products).values({
          workspaceId,
          sku: 'KOPI-01',
          name: 'Es Kopi Susu Duplikat',
          sellPriceIdr: 22000,
          costPriceIdr: 9000,
          stockQty: 10
        }),
      409
    )

    await db.batch([
      db
        .update(products)
        .set({ deletedAt: now, deletedBy: userId })
        .where(eq(products.id, productId)),
      db.insert(trash).values({
        workspaceId,
        entityType: 'product',
        entityId: productId,
        displayName: 'Es Kopi Susu',
        snapshotJson: JSON.stringify({ id: productId, sku: 'KOPI-01' }),
        deletedBy: userId,
        purgeAfter: new Date(now.getTime() + 86400000)
      })
    ])

    const [recreatedProduct] = await db
      .insert(products)
      .values({
        workspaceId,
        sku: 'KOPI-01',
        name: 'Es Kopi Susu Baru',
        sellPriceIdr: 24000,
        costPriceIdr: 9500,
        stockQty: 40
      })
      .returning({ id: products.id })

    expect(recreatedProduct.id).toMatch(UUID_V4_RE)

    const activeRows = await db
      .select({ id: products.id, sku: products.sku })
      .from(products)
      .where(isNull(products.deletedAt))

    expect(activeRows.some((row) => row.id === recreatedProduct.id && row.sku === 'KOPI-01')).toBe(
      true
    )
    expect(activeRows.some((row) => row.id === productId)).toBe(false)
  })
})

describe('Integrasi Drizzle D1 HITL Constraints & Index di workerd', () => {
  const bindings = cfEnv as unknown as TestBindings

  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menegakkan CHECK risk_tier, partial unique dedupe pending, dan pemakaian index', async () => {
    const db = createDbClient(bindings.DB)
    const { workspaceId, productId } = await seedWorkspaceAndProduct(db, 'b')

    const [run] = await db
      .insert(aiAgentRuns)
      .values({
        workspaceId,
        triggerType: 'proactive_scan',
        status: 'completed',
        startedAt: new Date()
      })
      .returning({ id: aiAgentRuns.id })

    expect(run.id).toMatch(UUID_V4_RE)

    await expectErrorStatus(
      () =>
        db.insert(aiActionProposals).values({
          workspaceId,
          runId: run.id,
          riskTier: 3,
          actionType: 'po_issue',
          status: 'pending_approval',
          dedupeKey: `po:${productId}`,
          title: 'Invalid tier',
          rationaleSummary: 'Uji check constraint',
          maskedEvidenceRefsJson: '[]',
          proposedPayloadJson: '{}'
        }),
      400
    )

    const [proposal] = await db
      .insert(aiActionProposals)
      .values({
        workspaceId,
        runId: run.id,
        riskTier: 2,
        actionType: 'po_issue',
        status: 'pending_approval',
        dedupeKey: `po:${productId}`,
        title: 'Pesan Ulang Susu',
        rationaleSummary: 'Stok kritis',
        maskedEvidenceRefsJson: '["SKU:KOPI-01"]',
        proposedPayloadJson: '{"qty":10}'
      })
      .returning({ id: aiActionProposals.id })

    expect(proposal.id).toMatch(UUID_V4_RE)

    await expectErrorStatus(
      () =>
        db.insert(aiActionProposals).values({
          workspaceId,
          runId: run.id,
          riskTier: 2,
          actionType: 'po_issue',
          status: 'pending_approval',
          dedupeKey: `po:${productId}`,
          title: 'Duplikat Pesan Ulang',
          rationaleSummary: 'Duplikat',
          maskedEvidenceRefsJson: '[]',
          proposedPayloadJson: '{}'
        }),
      409
    )

    const plan = await bindings.DB.prepare(
      'EXPLAIN QUERY PLAN SELECT id, name FROM products WHERE workspace_id = ? AND is_active = 1 AND deleted_at IS NULL ORDER BY stock_qty'
    )
      .bind(workspaceId)
      .all<{ detail: string }>()

    const planDetails = plan.results.map((r) => r.detail).join(' ')
    expect(planDetails).toContain('idx_products_ws_active_stock')
  })
})
