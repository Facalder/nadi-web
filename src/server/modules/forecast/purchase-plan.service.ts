import 'server-only'
import { formatBusinessDate, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { runForecastBacktest } from './forecast-backtest'
import { loadForecastInputs } from './forecast.repository'
import type { PurchasePlanDto } from './forecast.types'
import { computePurchasePlan, type PlanSupply } from './purchase-plan'
import { loadPurchaseInputs } from './purchase-plan.repository'

export async function loadWorkspacePurchasePlan(
  db: AppDatabase,
  workspaceId: string,
  now: Date
): Promise<PurchasePlanDto> {
  const fromRollupDate = addDaysToDateKey(formatBusinessDate(now, 'Asia/Jakarta'), -56)
  const [sales, purchasing] = await Promise.all([
    loadForecastInputs(db, workspaceId, fromRollupDate),
    loadPurchaseInputs(db, workspaceId)
  ])

  const supply = new Map<string, PlanSupply>()
  for (const { productId, ...source } of purchasing.supply) {
    if (!supply.has(productId)) supply.set(productId, source)
  }
  const known = new Set(purchasing.products.map((product) => product.id))

  const plan = computePurchasePlan({
    now,
    timezone: sales.timezone,
    products: purchasing.products,
    recipes: purchasing.recipes.filter((recipe) => known.has(recipe.ingredientId)),
    rollups: sales.rollups,
    calendarEvents: sales.calendarEvents,
    supply,
    openOrders: new Map(purchasing.openOrders.map((row) => [row.productId, row.qty]))
  })
  const backtest = runForecastBacktest({
    rollups: sales.rollups,
    calendarEvents: sales.calendarEvents,
    todayStr: plan.today
  })
  return { ...plan, backtest }
}

export function getWorkspacePurchasePlan(
  actor: AuthActor,
  bindings: RuntimeBindings,
  now = new Date()
): Promise<PurchasePlanDto> {
  const { workspaceId } = requireActiveWorkspace(actor)
  return loadWorkspacePurchasePlan(requireDb(bindings), workspaceId, now)
}
