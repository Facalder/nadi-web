import { and, eq, isNotNull } from 'drizzle-orm'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { createDbClient } from '@/server/db/client'
import { dailySalesRollups, purchaseOrderItems, purchaseOrders } from '@/server/db/schema'
import { runWorkspaceScanCore } from '@/server/modules/hitl/hitl-scanner'
import type { HitlServiceDeps } from '@/server/modules/hitl/hitl.types'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import type { AiAgentTriggerType } from '@/shared/enums'
import { createStore, testBindings } from './store-fixture'

export type Store = Awaited<ReturnType<typeof createStore>>

export type ProposalView = {
  id: string
  actionType: string
  status: string
  decidedBy: string | null
  rationaleSummary: string
  customerName: string | null
  proposedPayload: Record<string, unknown>
}

export const database = () => createDbClient(testBindings.DB)

export async function createSupplier(store: Store, name = 'Sumber Susu') {
  const res = await store.owner<{ id: string }>('POST', '/catalog/suppliers', {
    name,
    phone: '081200001111'
  })
  return res.data.id
}

export async function seedSales(workspaceId: string, productId: string, perDay: number, days = 20) {
  const today = formatBusinessDate(new Date(), 'Asia/Jakarta')
  for (let offset = 1; offset <= days; offset += 1) {
    await database()
      .insert(dailySalesRollups)
      .values({
        workspaceId,
        productId,
        businessDate: addDaysToDateKey(today, -offset),
        unitsSold: perDay,
        netRevenueIdr: perDay * 1000
      })
  }
}

export async function seedPastPurchase(
  workspaceId: string,
  supplierId: string,
  productId: string,
  unitCostIdr: number
) {
  const id = crypto.randomUUID()
  const createdAt = new Date(Date.now() - 10 * 86_400_000)
  await database()
    .insert(purchaseOrders)
    .values({
      id,
      workspaceId,
      supplierId,
      poNumber: `PO-LAMA-${id.slice(0, 8)}`,
      status: 'received',
      totalIdr: unitCostIdr * 10,
      createdAt,
      updatedAt: createdAt
    })
  await database()
    .insert(purchaseOrderItems)
    .values({
      workspaceId,
      purchaseOrderId: id,
      productId,
      qtyOrdered: 10,
      unitCostIdr,
      subtotalIdr: unitCostIdr * 10,
      createdAt
    })
}

export async function createLowStockItem(
  store: Store,
  options: { name: string; unitCostIdr?: number; supplierId?: string; salesDays?: number }
) {
  const unitCostIdr = options.unitCostIdr ?? 2000
  const res = await store.owner<{ id: string }>('POST', '/catalog/products', {
    name: options.name,
    sellPriceIdr: unitCostIdr * 2,
    costPriceIdr: unitCostIdr,
    stockQty: 2,
    minStockThreshold: 5
  })
  await seedSales(store.workspaceId, res.data.id, 4, options.salesDays)
  if (options.supplierId) {
    await seedPastPurchase(store.workspaceId, options.supplierId, res.data.id, unitCostIdr)
  }
  return res.data.id
}

export async function allowAutoRestock(store: Store, limits: Record<string, number> = {}) {
  return store.owner('PATCH', '/governance/policy', { autoRestockEnabled: true, ...limits })
}

export function scan(
  workspaceId: string,
  deps?: HitlServiceDeps,
  triggerType: AiAgentTriggerType = 'manual'
) {
  return runWorkspaceScanCore(
    database(),
    testBindings as never,
    { workspaceId, triggerType, triggeredBy: null, actorRole: 'owner', force: true },
    deps
  )
}

export async function listProposals(store: Store, status?: string) {
  const query = status ? `?status=${status}&limit=100` : '?limit=100'
  const res = await store.owner<{ items: ProposalView[] }>('GET', `/hitl/proposals${query}`)
  return res.data.items
}

export function listAssistantOrders(workspaceId: string) {
  return database()
    .select()
    .from(purchaseOrders)
    .where(
      and(eq(purchaseOrders.workspaceId, workspaceId), isNotNull(purchaseOrders.sourceProposalId))
    )
}

export function modelReplying(text: string, prompts: string[] = []): HitlServiceDeps {
  return {
    generateLlm: async (input) => {
      prompts.push(`${input.system ?? ''}\n${input.prompt}`)
      return {
        modelId: 'model-tiruan',
        usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
        text
      }
    }
  }
}
